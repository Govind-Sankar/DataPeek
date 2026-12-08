import time
from pathlib import Path

import duckdb

from services.duckdb_service import _classify_column, _quote_ident

ALLOWED_AGGS = {"COUNT", "SUM", "AVG", "MIN", "MAX"}
ALLOWED_OPS = {"=", "!=", ">", "<", ">=", "<=", "CONTAINS", "IS NOT NULL"}


def _build_where_clause(filters: list[dict], valid_cols: set[str]) -> tuple[str, list]:
    """Build a parameterized SQL WHERE clause from validated filter dicts."""
    if not filters:
        return "", []

    clauses = []
    params = []

    for flt in filters:
        col = flt.get("column")
        op = str(flt.get("operator", "=")).upper()
        val = flt.get("value")

        if not col or col not in valid_cols or op not in ALLOWED_OPS:
            continue

        q_col = _quote_ident(col)
        if op == "IS NOT NULL":
            clauses.append(f"{q_col} IS NOT NULL")
        elif op == "CONTAINS":
            if val is None or str(val) == "":
                continue
            clauses.append(f"LOWER(CAST({q_col} AS VARCHAR)) LIKE ?")
            params.append(f"%{str(val).lower()}%")
        else:
            if val is None or str(val) == "":
                continue
            if op in {">", "<", ">=", "<="}:
                clauses.append(f"TRY_CAST({q_col} AS DOUBLE) {op} TRY_CAST(? AS DOUBLE)")
                params.append(val)
            else:
                clauses.append(f"CAST({q_col} AS VARCHAR) {op} ?")
                params.append(str(val))

    if not clauses:
        return "", []
    return "WHERE " + " AND ".join(clauses), params


def generate_visualization(
    file_path: Path,
    chart_type: str,
    x_column: str | None = None,
    y_column: str | None = None,
    aggregation: str = "COUNT",
    bins: int = 12,
    filters: list[dict] | None = None,
) -> dict:
    """
    Compute chart-ready aggregated data from a CSV file using DuckDB.
    """
    started = time.perf_counter()
    agg = aggregation.upper() if aggregation else "COUNT"
    if agg not in ALLOWED_AGGS:
        agg = "COUNT"
    bins = max(4, min(30, int(bins or 12)))

    conn = duckdb.connect(database=":memory:")
    try:
        path_str = str(file_path)
        conn.read_csv(path_str, header=True).create_view("dataset_view")

        schema_rows = conn.execute("DESCRIBE dataset_view").fetchall()
        if not schema_rows:
            raise ValueError("CSV file contains no columns.")

        col_meta = []
        valid_cols = set()
        for col in schema_rows:
            name = str(col[0])
            dtype = str(col[1])
            cat, _ = _classify_column(dtype)
            col_meta.append({"name": name, "type": dtype, "category": cat})
            valid_cols.add(name)

        where_sql, where_params = _build_where_clause(filters or [], valid_cols)

        # Create filtered view
        if where_sql:
            conn.execute(
                f"CREATE TEMP VIEW filtered_view AS SELECT * FROM dataset_view {where_sql}",
                where_params,
            )
            view_name = "filtered_view"
        else:
            view_name = "dataset_view"

        filtered_rows = int(conn.execute(f"SELECT COUNT(*) FROM {view_name}").fetchone()[0] or 0)

        payload: dict = {}

        if chart_type == "histogram":
            target_col = x_column or next(
                (c["name"] for c in col_meta if c["category"] == "numerical"), None
            )
            if not target_col or target_col not in valid_cols:
                raise ValueError("Histogram requires a valid numerical column.")
            q_col = _quote_ident(target_col)
            bounds = conn.execute(
                f"""
                SELECT MIN(CAST({q_col} AS DOUBLE)), MAX(CAST({q_col} AS DOUBLE))
                FROM {view_name}
                WHERE {q_col} IS NOT NULL
                """
            ).fetchone()
            min_v, max_v = bounds[0], bounds[1]
            if min_v is None or max_v is None:
                payload = {"column": target_col, "bins": []}
            elif min_v == max_v:
                cnt = int(
                    conn.execute(
                        f"SELECT COUNT(*) FROM {view_name} WHERE {q_col} IS NOT NULL"
                    ).fetchone()[0]
                    or 0
                )
                payload = {
                    "column": target_col,
                    "bins": [{"label": f"{round(float(min_v), 2)}", "min": float(min_v), "max": float(max_v), "count": cnt}],
                }
            else:
                min_f, max_f = float(min_v), float(max_v)
                width = (max_f - min_f) / bins
                rows = conn.execute(
                    f"""
                    SELECT
                        LEAST(?, FLOOR((CAST({q_col} AS DOUBLE) - ?) / ?))::INT AS bucket,
                        COUNT(*) AS cnt
                    FROM {view_name}
                    WHERE {q_col} IS NOT NULL
                    GROUP BY 1
                    ORDER BY 1
                    """,
                    [bins - 1, min_f, width],
                ).fetchall()
                counts_map = {int(r[0]): int(r[1]) for r in rows}
                bin_list = []
                for i in range(bins):
                    b_min = min_f + i * width
                    b_max = min_f + (i + 1) * width
                    bin_list.append(
                        {
                            "label": f"{round(b_min, 1)}–{round(b_max, 1)}",
                            "min": round(b_min, 3),
                            "max": round(b_max, 3),
                            "count": counts_map.get(i, 0),
                        }
                    )
                payload = {"column": target_col, "bins": bin_list}

        elif chart_type in {"bar", "pie"}:
            cat_col = x_column or next(
                (c["name"] for c in col_meta if c["category"] == "categorical"),
                col_meta[0]["name"],
            )
            if cat_col not in valid_cols:
                raise ValueError("Invalid X column selected.")
            q_x = _quote_ident(cat_col)

            if agg == "COUNT" or not y_column or y_column not in valid_cols:
                metric_sql = "COUNT(*)"
                y_label = "Count"
            else:
                q_y = _quote_ident(y_column)
                metric_sql = f"ROUND({agg}(CAST({q_y} AS DOUBLE)), 2)"
                y_label = f"{agg}({y_column})"

            limit = 10 if chart_type == "pie" else 15
            rows = conn.execute(
                f"""
                SELECT COALESCE(CAST({q_x} AS VARCHAR), 'NULL') AS lbl, {metric_sql} AS val
                FROM {view_name}
                GROUP BY 1
                ORDER BY 2 DESC NULLS LAST
                LIMIT ?
                """,
                [limit],
            ).fetchall()
            payload = {
                "x_column": cat_col,
                "y_label": y_label,
                "items": [
                    {"label": str(r[0]), "value": float(r[1] or 0)}
                    for r in rows
                ],
            }

        elif chart_type == "line":
            x_col = x_column or next(
                (c["name"] for c in col_meta if c["category"] == "datetime"),
                col_meta[0]["name"],
            )
            if x_col not in valid_cols:
                raise ValueError("Invalid X column selected.")
            q_x = _quote_ident(x_col)

            if agg == "COUNT" or not y_column or y_column not in valid_cols:
                metric_sql = "COUNT(*)"
                y_label = "Count"
            else:
                q_y = _quote_ident(y_column)
                metric_sql = f"ROUND({agg}(CAST({q_y} AS DOUBLE)), 2)"
                y_label = f"{agg}({y_column})"

            rows = conn.execute(
                f"""
                SELECT CAST({q_x} AS VARCHAR) AS lbl, {metric_sql} AS val
                FROM {view_name}
                WHERE {q_x} IS NOT NULL
                GROUP BY 1
                ORDER BY 1 ASC
                LIMIT 60
                """
            ).fetchall()
            payload = {
                "x_column": x_col,
                "y_label": y_label,
                "points": [
                    {"label": str(r[0]), "value": float(r[1] or 0)}
                    for r in rows
                ],
            }

        elif chart_type == "scatter":
            num_cols = [c["name"] for c in col_meta if c["category"] == "numerical"]
            if len(num_cols) < 2 and (not x_column or not y_column):
                raise ValueError("Scatter plot requires two numerical columns.")
            x_col = x_column if x_column in valid_cols else num_cols[0]
            y_col = y_column if y_column in valid_cols else (num_cols[1] if len(num_cols) > 1 else num_cols[0])
            q_x = _quote_ident(x_col)
            q_y = _quote_ident(y_col)

            rows = conn.execute(
                f"""
                SELECT CAST({q_x} AS DOUBLE) AS x_val, CAST({q_y} AS DOUBLE) AS y_val
                FROM {view_name}
                WHERE {q_x} IS NOT NULL AND {q_y} IS NOT NULL
                LIMIT 500
                """
            ).fetchall()
            payload = {
                "x_column": x_col,
                "y_column": y_col,
                "points": [{"x": float(r[0]), "y": float(r[1])} for r in rows],
            }

        elif chart_type == "box":
            num_cols = [c["name"] for c in col_meta if c["category"] == "numerical"]
            if not num_cols and not y_column:
                raise ValueError("Box plot requires a numerical column.")
            y_col = y_column if y_column in valid_cols else num_cols[0]
            q_y = _quote_ident(y_col)

            if x_column and x_column in valid_cols and x_column != y_col:
                q_x = _quote_ident(x_column)
                rows = conn.execute(
                    f"""
                    SELECT
                        COALESCE(CAST({q_x} AS VARCHAR), 'NULL') AS grp,
                        MIN(CAST({q_y} AS DOUBLE)),
                        QUANTILE_CONT(CAST({q_y} AS DOUBLE), 0.25),
                        QUANTILE_CONT(CAST({q_y} AS DOUBLE), 0.50),
                        QUANTILE_CONT(CAST({q_y} AS DOUBLE), 0.75),
                        MAX(CAST({q_y} AS DOUBLE)),
                        COUNT(*)
                    FROM {view_name}
                    WHERE {q_y} IS NOT NULL
                    GROUP BY 1
                    ORDER BY 7 DESC
                    LIMIT 8
                    """
                ).fetchall()
            else:
                rows = conn.execute(
                    f"""
                    SELECT
                        '{y_col.replace(chr(39), '')}' AS grp,
                        MIN(CAST({q_y} AS DOUBLE)),
                        QUANTILE_CONT(CAST({q_y} AS DOUBLE), 0.25),
                        QUANTILE_CONT(CAST({q_y} AS DOUBLE), 0.50),
                        QUANTILE_CONT(CAST({q_y} AS DOUBLE), 0.75),
                        MAX(CAST({q_y} AS DOUBLE)),
                        COUNT(*)
                    FROM {view_name}
                    WHERE {q_y} IS NOT NULL
                    """
                ).fetchall()

            boxes = []
            for r in rows:
                if r[1] is None:
                    continue
                boxes.append(
                    {
                        "label": str(r[0]),
                        "min": round(float(r[1]), 3),
                        "q1": round(float(r[2]), 3),
                        "median": round(float(r[3]), 3),
                        "q3": round(float(r[4]), 3),
                        "max": round(float(r[5]), 3),
                        "count": int(r[6]),
                    }
                )
            payload = {"y_column": y_col, "boxes": boxes}

        elif chart_type == "correlation_heatmap":
            num_cols = [c["name"] for c in col_meta if c["category"] == "numerical"][:10]
            matrix = []
            for c1 in num_cols:
                row_vals = []
                for c2 in num_cols:
                    if c1 == c2:
                        row_vals.append(1.0)
                    else:
                        r_val = conn.execute(
                            f"SELECT CORR(CAST({_quote_ident(c1)} AS DOUBLE), CAST({_quote_ident(c2)} AS DOUBLE)) FROM {view_name}"
                        ).fetchone()[0]
                        row_vals.append(round(float(r_val), 2) if r_val is not None and r_val == r_val else 0.0)
                matrix.append(row_vals)
            payload = {"columns": num_cols, "matrix": matrix}

        elif chart_type == "missing_heatmap":
            target_cols = [c["name"] for c in col_meta][:12]
            if filtered_rows == 0:
                payload = {"columns": target_cols, "buckets": []}
            else:
                num_buckets = min(10, filtered_rows)
                bucket_size = max(1, (filtered_rows + num_buckets - 1) // num_buckets)
                null_selects = ", ".join(
                    f"ROUND(AVG(CASE WHEN {_quote_ident(col)} IS NULL OR TRIM(CAST({_quote_ident(col)} AS VARCHAR)) = '' THEN 100.0 ELSE 0.0 END), 1)"
                    for col in target_cols
                )
                rows = conn.execute(
                    f"""
                    WITH numbered AS (
                        SELECT *, ((ROW_NUMBER() OVER () - 1) / ?)::INT AS bucket_id
                        FROM {view_name}
                    )
                    SELECT bucket_id, {null_selects}
                    FROM numbered
                    GROUP BY 1
                    ORDER BY 1
                    LIMIT 10
                    """,
                    [bucket_size],
                ).fetchall()
                buckets = [
                    {
                        "label": f"Slice {int(r[0]) + 1}",
                        "values": [float(r[idx + 1] or 0.0) for idx in range(len(target_cols))],
                    }
                    for r in rows
                ]
                payload = {"columns": target_cols, "buckets": buckets}
        else:
            raise ValueError(f"Unsupported chart type: {chart_type}")

        elapsed_ms = max(1, round((time.perf_counter() - started) * 1000))
        return {
            "chart_type": chart_type,
            "filtered_rows": filtered_rows,
            "execution_ms": elapsed_ms,
            "columns_meta": col_meta,
            "data": payload,
        }
    except duckdb.Error as exc:
        raise ValueError(f"Visualization query failed: {exc}") from exc
    finally:
        conn.close()
