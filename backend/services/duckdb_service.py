import datetime
import decimal
import time
from pathlib import Path

import duckdb


def _quote_ident(identifier: str) -> str:
    """Safely quote a SQL identifier for DuckDB."""
    escaped = identifier.replace('"', '""')
    return f'"{escaped}"'


def _serialize_cell(value):
    """Convert DuckDB Python values into JSON-serializable primitives."""
    if value is None:
        return None
    if isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, decimal.Decimal):
        return float(value)
    if isinstance(value, (datetime.datetime, datetime.date, datetime.time)):
        return value.isoformat()
    return str(value)


def inspect_csv(file_path: Path) -> dict:
    """
    Inspect a CSV file with DuckDB to extract row count, column count, and inferred schema.
    Raises ValueError if DuckDB cannot parse the file as a valid CSV.
    """
    conn = duckdb.connect(database=":memory:")
    try:
        path_str = str(file_path)
        schema_rows = conn.execute(
            "DESCRIBE SELECT * FROM read_csv_auto(?, header=true)",
            [path_str],
        ).fetchall()

        if not schema_rows:
            raise ValueError("CSV file contains no columns.")

        row_count_result = conn.execute(
            "SELECT COUNT(*) FROM read_csv_auto(?, header=true)",
            [path_str],
        ).fetchone()
        row_count = int(row_count_result[0]) if row_count_result else 0

        schema = [
            {"name": str(col[0]), "type": str(col[1])}
            for col in schema_rows
        ]
        return {
            "rows": row_count,
            "columns": len(schema),
            "schema": schema,
        }
    except duckdb.Error as exc:
        raise ValueError(f"Invalid CSV format: {exc}") from exc
    finally:
        conn.close()


def get_dataset_overview(file_path: Path, preview_limit: int = 6) -> dict:
    """
    Compute dataset-level overview KPIs (rows, cols, completeness, duplicates, missing cells)
    and return the first `preview_limit` rows using DuckDB.
    """
    started = time.perf_counter()
    conn = duckdb.connect(database=":memory:")
    try:
        path_str = str(file_path)
        conn.read_csv(path_str, header=True).create_view("dataset_view")

        schema_rows = conn.execute("DESCRIBE dataset_view").fetchall()
        if not schema_rows:
            raise ValueError("CSV file contains no columns.")

        preview_columns = [
            {"name": str(col[0]), "type": str(col[1])}
            for col in schema_rows
        ]
        col_names = [col["name"] for col in preview_columns]
        num_cols = len(col_names)

        row_count_res = conn.execute("SELECT COUNT(*) FROM dataset_view").fetchone()
        total_rows = int(row_count_res[0]) if row_count_res else 0

        distinct_res = conn.execute(
            "SELECT COUNT(*) FROM (SELECT DISTINCT * FROM dataset_view)"
        ).fetchone()
        distinct_rows = int(distinct_res[0]) if distinct_res else total_rows
        duplicate_rows = max(0, total_rows - distinct_rows)

        if total_rows > 0 and num_cols > 0:
            null_exprs = " + ".join(
                f"SUM(CASE WHEN {_quote_ident(name)} IS NULL THEN 1 ELSE 0 END)"
                for name in col_names
            )
            missing_res = conn.execute(f"SELECT {null_exprs} FROM dataset_view").fetchone()
            missing_cells = int(missing_res[0] or 0) if missing_res else 0
            total_cells = total_rows * num_cols
            completeness = round(((total_cells - missing_cells) / total_cells) * 100.0, 1)
        else:
            missing_cells = 0
            completeness = 100.0

        raw_preview = conn.execute(
            "SELECT * FROM dataset_view LIMIT ?",
            [preview_limit],
        ).fetchall()
        preview_rows = [
            {
                col_names[idx]: _serialize_cell(row[idx])
                for idx in range(num_cols)
            }
            for row in raw_preview
        ]

        elapsed_ms = max(1, round((time.perf_counter() - started) * 1000))
        return {
            "rows": total_rows,
            "columns": num_cols,
            "completeness": completeness,
            "duplicate_rows": duplicate_rows,
            "missing_cells": missing_cells,
            "profile_time_ms": elapsed_ms,
            "preview_columns": preview_columns,
            "preview_rows": preview_rows,
        }
    except duckdb.Error as exc:
        raise ValueError(f"Failed to profile CSV: {exc}") from exc
    finally:
        conn.close()


_INTEGER_TYPES = {
    "TINYINT",
    "SMALLINT",
    "INTEGER",
    "INT",
    "INT4",
    "BIGINT",
    "INT8",
    "HUGEINT",
    "UTINYINT",
    "USMALLINT",
    "UINTEGER",
    "UBIGINT",
}
_FLOAT_TYPES = {"FLOAT", "FLOAT4", "DOUBLE", "FLOAT8", "REAL", "DECIMAL", "NUMERIC"}
_DATETIME_TYPES = {"DATE", "TIMESTAMP", "TIMESTAMP_S", "TIMESTAMP_MS", "TIMESTAMP_NS", "TIMESTAMPTZ", "TIME"}


def _classify_column(duckdb_type: str) -> tuple[str, str]:
    """Return (category, detail_label) for a DuckDB column type."""
    base = duckdb_type.upper().split("(")[0].strip()
    if base in _INTEGER_TYPES:
        return "numerical", "Numerical (Discrete)"
    if base in _FLOAT_TYPES:
        return "numerical", "Numerical (Continuous)"
    if base in _DATETIME_TYPES:
        return "datetime", "Date/Time"
    if base in {"BOOLEAN", "BOOL"}:
        return "categorical", "Categorical (Boolean)"
    return "categorical", "Categorical"


def get_dataset_schema(file_path: Path) -> dict:
    """
    Compute dataset schema table rows and column-type summary counts using DuckDB.
    """
    started = time.perf_counter()
    conn = duckdb.connect(database=":memory:")
    try:
        path_str = str(file_path)
        conn.read_csv(path_str, header=True).create_view("dataset_view")

        schema_rows = conn.execute("DESCRIBE dataset_view").fetchall()
        if not schema_rows:
            raise ValueError("CSV file contains no columns.")

        row_count_res = conn.execute("SELECT COUNT(*) FROM dataset_view").fetchone()
        total_rows = int(row_count_res[0]) if row_count_res else 0

        columns_info = []
        numerical_count = 0
        categorical_count = 0
        datetime_count = 0

        for col in schema_rows:
            col_name = str(col[0])
            col_type = str(col[1])
            category, detail_label = _classify_column(col_type)
            if category == "numerical":
                numerical_count += 1
            elif category == "datetime":
                datetime_count += 1
            else:
                categorical_count += 1

            q_col = _quote_ident(col_name)
            stats_row = conn.execute(
                f"""
                SELECT
                    SUM(CASE WHEN {q_col} IS NULL THEN 1 ELSE 0 END) AS null_count,
                    COUNT(DISTINCT {q_col}) AS distinct_count,
                    COUNT({q_col}) AS non_null_count
                FROM dataset_view
                """
            ).fetchone()

            null_count = int(stats_row[0] or 0) if stats_row else 0
            distinct_count = int(stats_row[1] or 0) if stats_row else 0
            non_null_count = int(stats_row[2] or 0) if stats_row else 0
            null_pct = round((null_count / total_rows) * 100.0, 1) if total_rows > 0 else 0.0
            duplicate_values = max(0, non_null_count - distinct_count)

            columns_info.append(
                {
                    "name": col_name,
                    "type": col_type,
                    "category": category,
                    "detail": detail_label,
                    "null_count": null_count,
                    "null_pct": null_pct,
                    "distinct_count": distinct_count,
                    "duplicate_values": duplicate_values,
                }
            )

        elapsed_ms = max(1, round((time.perf_counter() - started) * 1000))
        return {
            "total_rows": total_rows,
            "total_columns": len(columns_info),
            "numerical_count": numerical_count,
            "categorical_count": categorical_count,
            "datetime_count": datetime_count,
            "profile_time_ms": elapsed_ms,
            "columns": columns_info,
        }
    except duckdb.Error as exc:
        raise ValueError(f"Failed to inspect schema: {exc}") from exc
    finally:
        conn.close()


def _format_num(value) -> float | None:
    if value is None:
        return None
    val = float(value)
    if val != val:  # NaN check
        return None
    return round(val, 4)


def get_column_stats(file_path: Path, column_name: str) -> dict:
    """
    Compute detailed column-level statistics (numerical, categorical, or datetime) via DuckDB.
    """
    conn = duckdb.connect(database=":memory:")
    try:
        path_str = str(file_path)
        conn.read_csv(path_str, header=True).create_view("dataset_view")

        schema_rows = conn.execute("DESCRIBE dataset_view").fetchall()
        col_map = {str(col[0]): str(col[1]) for col in schema_rows}
        if column_name not in col_map:
            raise KeyError(f"Column '{column_name}' not found.")

        col_type = col_map[column_name]
        category, detail_label = _classify_column(col_type)
        q_col = _quote_ident(column_name)

        base_row = conn.execute(
            f"""
            SELECT
                COUNT(*) AS total_rows,
                SUM(CASE WHEN {q_col} IS NULL THEN 1 ELSE 0 END) AS null_count,
                COUNT({q_col}) AS non_null_count,
                COUNT(DISTINCT {q_col}) AS distinct_count
            FROM dataset_view
            """
        ).fetchone()

        total_rows = int(base_row[0] or 0)
        null_count = int(base_row[1] or 0)
        non_null_count = int(base_row[2] or 0)
        distinct_count = int(base_row[3] or 0)
        null_pct = round((null_count / total_rows) * 100.0, 1) if total_rows > 0 else 0.0

        result = {
            "name": column_name,
            "type": col_type,
            "category": category,
            "detail": detail_label,
            "total_rows": total_rows,
            "null_count": null_count,
            "null_pct": null_pct,
            "non_null_count": non_null_count,
            "distinct_count": distinct_count,
        }

        if category == "numerical":
            num_row = conn.execute(
                f"""
                SELECT
                    AVG(CAST({q_col} AS DOUBLE)),
                    MEDIAN(CAST({q_col} AS DOUBLE)),
                    MODE({q_col}),
                    MIN({q_col}),
                    MAX({q_col}),
                    STDDEV_SAMP(CAST({q_col} AS DOUBLE)),
                    VAR_SAMP(CAST({q_col} AS DOUBLE)),
                    QUANTILE_CONT(CAST({q_col} AS DOUBLE), 0.25),
                    QUANTILE_CONT(CAST({q_col} AS DOUBLE), 0.50),
                    QUANTILE_CONT(CAST({q_col} AS DOUBLE), 0.75),
                    SUM(CASE WHEN {q_col} = 0 THEN 1 ELSE 0 END),
                    SUM(CASE WHEN {q_col} < 0 THEN 1 ELSE 0 END)
                FROM dataset_view
                WHERE {q_col} IS NOT NULL
                """
            ).fetchone()

            result["stats"] = {
                "mean": _format_num(num_row[0]),
                "median": _format_num(num_row[1]),
                "mode": _serialize_cell(num_row[2]),
                "min": _serialize_cell(num_row[3]),
                "max": _serialize_cell(num_row[4]),
                "std_dev": _format_num(num_row[5]),
                "variance": _format_num(num_row[6]),
                "q1": _format_num(num_row[7]),
                "q2": _format_num(num_row[8]),
                "q3": _format_num(num_row[9]),
                "unique_count": distinct_count,
                "zero_count": int(num_row[10] or 0),
                "negative_count": int(num_row[11] or 0),
            }
        elif category == "datetime":
            dt_row = conn.execute(
                f"""
                SELECT
                    MIN({q_col}),
                    MAX({q_col}),
                    DATEDIFF('day', MIN(CAST({q_col} AS DATE)), MAX(CAST({q_col} AS DATE))),
                    COUNT(DISTINCT CAST({q_col} AS DATE))
                FROM dataset_view
                WHERE {q_col} IS NOT NULL
                """
            ).fetchone()

            earliest = _serialize_cell(dt_row[0])
            latest = _serialize_cell(dt_row[1])
            range_days = int(dt_row[2]) if dt_row[2] is not None else None
            distinct_days = int(dt_row[3] or 0)
            missing_calendar_days = (
                max(0, (range_days + 1) - distinct_days)
                if range_days is not None and distinct_days > 1
                else None
            )

            freq_rows = conn.execute(
                f"""
                SELECT
                    STRFTIME(CAST({q_col} AS TIMESTAMP), '%Y-%m') AS bucket,
                    COUNT(*) AS cnt
                FROM dataset_view
                WHERE {q_col} IS NOT NULL
                GROUP BY 1
                ORDER BY 2 DESC, 1 DESC
                LIMIT 8
                """
            ).fetchall()

            result["stats"] = {
                "earliest": earliest,
                "latest": latest,
                "range_days": range_days,
                "missing_dates_null": null_count,
                "missing_calendar_days": missing_calendar_days,
                "frequency_distribution": [
                    {
                        "label": str(r[0]),
                        "count": int(r[1]),
                        "pct": round((int(r[1]) / non_null_count) * 100.0, 1)
                        if non_null_count > 0
                        else 0.0,
                    }
                    for r in freq_rows
                ],
            }
        else:
            freq_desc = conn.execute(
                f"""
                SELECT CAST({q_col} AS VARCHAR) AS val, COUNT(*) AS cnt
                FROM dataset_view
                WHERE {q_col} IS NOT NULL
                GROUP BY 1
                ORDER BY 2 DESC, 1 ASC
                LIMIT 8
                """
            ).fetchall()

            least_rows = conn.execute(
                f"""
                SELECT CAST({q_col} AS VARCHAR) AS val, COUNT(*) AS cnt
                FROM dataset_view
                WHERE {q_col} IS NOT NULL
                GROUP BY 1
                ORDER BY 2 ASC, 1 ASC
                LIMIT 3
                """
            ).fetchall()

            def _cat_item(row):
                cnt = int(row[1])
                return {
                    "value": str(row[0]),
                    "count": cnt,
                    "pct": round((cnt / non_null_count) * 100.0, 1)
                    if non_null_count > 0
                    else 0.0,
                }

            cardinality_ratio = (
                round((distinct_count / non_null_count) * 100.0, 1)
                if non_null_count > 0
                else 0.0
            )
            result["stats"] = {
                "unique_categories": distinct_count,
                "cardinality_pct": cardinality_ratio,
                "most_frequent": _cat_item(freq_desc[0]) if freq_desc else None,
                "least_frequent": [_cat_item(r) for r in least_rows],
                "frequency_distribution": [_cat_item(r) for r in freq_desc],
            }

        return result
    except duckdb.Error as exc:
        raise ValueError(f"Failed to compute column stats: {exc}") from exc
    finally:
        conn.close()
