import csv
import io
import re
import time
from pathlib import Path

import duckdb

from services.duckdb_service import _quote_ident, _serialize_cell
from services.viz_service import ALLOWED_OPS

FORBIDDEN_SQL_PATTERN = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|REPLACE|ATTACH|DETACH|COPY|PRAGMA|CALL)\b",
    re.IGNORECASE,
)


def _build_explorer_where(
    filters: list[dict],
    search: str | None,
    col_names: list[str],
) -> tuple[str, list, str]:
    """
    Build parameterized SQL WHERE clause and human-readable SQL preview string
    from UI filters and global search.
    """
    clauses = []
    preview_clauses = []
    params = []
    valid_cols = set(col_names)

    for flt in filters or []:
        col = flt.get("column")
        op = str(flt.get("operator", "=")).upper()
        val = flt.get("value")

        if not col or col not in valid_cols or op not in ALLOWED_OPS | {"IS NULL"}:
            continue

        q_col = _quote_ident(col)
        if op in {"IS NULL", "IS NOT NULL"}:
            clauses.append(f"{q_col} {op}")
            preview_clauses.append(f"{q_col} {op}")
        elif op == "CONTAINS":
            if val is None or str(val) == "":
                continue
            clauses.append(f"LOWER(CAST({q_col} AS VARCHAR)) LIKE ?")
            params.append(f"%{str(val).lower()}%")
            safe_val = str(val).replace("'", "''")
            preview_clauses.append(f"LOWER(CAST({q_col} AS VARCHAR)) LIKE '%{safe_val.lower()}%'")
        else:
            if val is None or str(val) == "":
                continue
            if op in {">", "<", ">=", "<="}:
                clauses.append(f"TRY_CAST({q_col} AS DOUBLE) {op} TRY_CAST(? AS DOUBLE)")
                params.append(val)
                preview_clauses.append(f"{q_col} {op} {val}")
            else:
                clauses.append(f"CAST({q_col} AS VARCHAR) {op} ?")
                params.append(str(val))
                safe_val = str(val).replace("'", "''")
                preview_clauses.append(f"CAST({q_col} AS VARCHAR) {op} '{safe_val}'")

    if search and search.strip():
        term = search.strip()
        like_param = f"%{term.lower()}%"
        or_parts = [f"LOWER(CAST({_quote_ident(c)} AS VARCHAR)) LIKE ?" for c in col_names]
        clauses.append("(" + " OR ".join(or_parts) + ")")
        params.extend([like_param] * len(col_names))
        safe_term = term.replace("'", "''").lower()
        preview_clauses.append(f"/* search: '{safe_term}' across {len(col_names)} cols */")

    if not clauses:
        return "", [], ""

    return (
        "WHERE " + " AND ".join(clauses),
        params,
        "WHERE " + " AND ".join(preview_clauses),
    )


def _prepare_explorer_query(
    conn: duckdb.DuckDBPyConnection,
    file_path: Path,
    search: str | None = None,
    sort_by: str | None = None,
    sort_dir: str = "asc",
    filters: list[dict] | None = None,
    sql_query: str | None = None,
) -> tuple[str, list, str, list[dict]]:
    """Create `dataset` view in DuckDB and return (base_sql, base_params, generated_sql, columns)."""
    conn.read_csv(str(file_path), header=True).create_view("dataset")
    base_schema = conn.execute("DESCRIBE dataset").fetchall()
    if not base_schema:
        raise ValueError("CSV file contains no columns.")
    base_cols = [str(c[0]) for c in base_schema]

    if sql_query and sql_query.strip():
        clean_sql = sql_query.strip().rstrip(";").strip()
        if FORBIDDEN_SQL_PATTERN.search(clean_sql):
            raise ValueError("Only read-only SELECT / WITH queries are permitted.")
        if not re.match(r"^(SELECT|WITH)\b", clean_sql, re.IGNORECASE):
            raise ValueError("Query must start with SELECT or WITH.")

        base_sql = clean_sql
        base_params: list = []
        generated_sql = clean_sql + ";"
    else:
        where_sql, where_params, preview_where = _build_explorer_where(
            filters or [], search, base_cols
        )
        order_sql = ""
        if sort_by and sort_by in base_cols:
            direction = "DESC" if str(sort_dir).lower() == "desc" else "ASC"
            order_sql = f"ORDER BY {_quote_ident(sort_by)} {direction} NULLS LAST"

        base_sql = f"SELECT * FROM dataset {where_sql} {order_sql}".strip()
        base_params = where_params

        preview_parts = ["SELECT *", "FROM dataset"]
        if preview_where:
            preview_parts.append(preview_where)
        if order_sql:
            preview_parts.append(order_sql)
        generated_sql = "\n".join(preview_parts) + ";"

    cur = conn.execute(f"SELECT * FROM ({base_sql}) AS _q LIMIT 0", base_params)
    columns = [
        {"name": str(desc[0]), "type": str(desc[1]).upper() if desc[1] else "VARCHAR"}
        for desc in (cur.description or [])
    ]
    return base_sql, base_params, generated_sql, columns


def query_dataset_explorer(
    file_path: Path,
    page: int = 1,
    page_size: int = 25,
    search: str | None = None,
    sort_by: str | None = None,
    sort_dir: str = "asc",
    filters: list[dict] | None = None,
    sql_query: str | None = None,
) -> dict:
    """Execute paginated UI explorer query or custom SQL query via DuckDB."""
    started = time.perf_counter()
    page = max(1, int(page))
    page_size = max(10, min(200, int(page_size)))

    conn = duckdb.connect(database=":memory:")
    try:
        base_sql, base_params, generated_sql, columns = _prepare_explorer_query(
            conn=conn,
            file_path=file_path,
            search=search,
            sort_by=sort_by,
            sort_dir=sort_dir,
            filters=filters,
            sql_query=sql_query,
        )

        total_rows = int(
            conn.execute(f"SELECT COUNT(*) FROM ({base_sql}) AS _cnt", base_params).fetchone()[0]
            or 0
        )
        total_pages = max(1, (total_rows + page_size - 1) // page_size)
        safe_page = min(page, total_pages)
        offset = (safe_page - 1) * page_size

        raw_rows = conn.execute(
            f"SELECT * FROM ({base_sql}) AS _pg LIMIT ? OFFSET ?",
            [*base_params, page_size, offset],
        ).fetchall()

        col_names = [c["name"] for c in columns]
        rows = [
            {col_names[idx]: _serialize_cell(row[idx]) for idx in range(len(col_names))}
            for row in raw_rows
        ]

        elapsed_ms = max(1, round((time.perf_counter() - started) * 1000))
        return {
            "columns": columns,
            "rows": rows,
            "total_rows": total_rows,
            "page": safe_page,
            "page_size": page_size,
            "total_pages": total_pages,
            "execution_ms": elapsed_ms,
            "generated_sql": generated_sql,
        }
    except duckdb.Error as exc:
        raise ValueError(f"SQL execution error: {exc}") from exc
    finally:
        conn.close()


def export_dataset_explorer_csv(
    file_path: Path,
    search: str | None = None,
    sort_by: str | None = None,
    sort_dir: str = "asc",
    filters: list[dict] | None = None,
    sql_query: str | None = None,
    selected_columns: list[str] | None = None,
) -> str:
    """Export filtered/sorted/SQL query results as a CSV string."""
    conn = duckdb.connect(database=":memory:")
    try:
        base_sql, base_params, _, columns = _prepare_explorer_query(
            conn=conn,
            file_path=file_path,
            search=search,
            sort_by=sort_by,
            sort_dir=sort_dir,
            filters=filters,
            sql_query=sql_query,
        )
        all_col_names = [c["name"] for c in columns]
        export_cols = (
            [c for c in selected_columns if c in all_col_names]
            if selected_columns
            else all_col_names
        )
        if not export_cols:
            export_cols = all_col_names

        select_sql = ", ".join(_quote_ident(c) for c in export_cols)
        raw_rows = conn.execute(
            f"SELECT {select_sql} FROM ({base_sql}) AS _exp",
            base_params,
        ).fetchall()

        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(export_cols)
        for row in raw_rows:
            writer.writerow(["" if v is None else _serialize_cell(v) for v in row])
        return buf.getvalue()
    except duckdb.Error as exc:
        raise ValueError(f"Export failed: {exc}") from exc
    finally:
        conn.close()
