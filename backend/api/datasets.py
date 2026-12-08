from fastapi import APIRouter, File, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from pydantic import BaseModel

from services.duckdb_service import (
    get_column_stats,
    get_dataset_overview,
    get_dataset_schema,
    inspect_csv,
)
from services.explorer_service import export_dataset_explorer_csv, query_dataset_explorer
from services.quality_service import analyze_dataset_quality
from services.report_service import (
    export_column_stats_csv,
    export_health_report_html,
    generate_health_report,
)
from services.storage_service import (
    detect_file_encoding,
    format_file_size,
    get_sample_file,
    list_sample_files,
    resolve_dataset_file,
    save_uploaded_csv,
)
from services.viz_service import generate_visualization

router = APIRouter(prefix="/datasets", tags=["datasets"])


class FilterCondition(BaseModel):
    column: str
    operator: str = "="
    value: str | float | int | None = None


class VisualizationRequest(BaseModel):
    chart_type: str = "histogram"
    x_column: str | None = None
    y_column: str | None = None
    aggregation: str = "COUNT"
    bins: int = 12
    filters: list[FilterCondition] = []


class ExplorerQueryRequest(BaseModel):
    page: int = 1
    page_size: int = 25
    search: str | None = None
    sort_by: str | None = None
    sort_dir: str = "asc"
    filters: list[FilterCondition] = []
    sql_query: str | None = None
    selected_columns: list[str] | None = None


@router.get("/samples")
def get_samples() -> dict:
    """List available sample CSV datasets in storage/datasets/samples/."""
    samples = []
    for index, path in enumerate(list_sample_files()):
        size_bytes = path.stat().st_size
        try:
            meta = inspect_csv(path)
        except ValueError:
            continue

        samples.append(
            {
                "id": path.stem,
                "name": path.name,
                "size_bytes": size_bytes,
                "size_label": format_file_size(size_bytes),
                "rows": meta["rows"],
                "columns": meta["columns"],
                "featured": index == 0,
                "source": "sample",
                "status": "ready",
            }
        )

    return {"samples": samples}


@router.post("/samples/{sample_id}/load")
def load_sample(sample_id: str) -> dict:
    """Inspect and return metadata for a selected sample dataset."""
    path = get_sample_file(sample_id)
    size_bytes = path.stat().st_size
    try:
        meta = inspect_csv(path)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return {
        "id": path.stem,
        "name": path.name,
        "size_bytes": size_bytes,
        "size_label": format_file_size(size_bytes),
        "rows": meta["rows"],
        "columns": meta["columns"],
        "schema": meta["schema"],
        "source": "sample",
        "status": "ready",
    }


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_dataset(file: UploadFile = File(...)) -> dict:
    """Validate, store, and inspect a user-uploaded CSV file (max 50 MB)."""
    dataset_id, safe_name, stored_path, size_bytes = await save_uploaded_csv(file)

    try:
        meta = inspect_csv(stored_path)
    except ValueError as exc:
        stored_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return {
        "id": dataset_id,
        "name": safe_name,
        "stored_name": stored_path.name,
        "size_bytes": size_bytes,
        "size_label": format_file_size(size_bytes),
        "rows": meta["rows"],
        "columns": meta["columns"],
        "schema": meta["schema"],
        "source": "upload",
        "status": "ready",
    }


@router.get("/{dataset_id}/overview")
def dataset_overview(
    dataset_id: str,
    source: str = Query(default="upload", pattern="^(upload|sample)$"),
) -> dict:
    """Return overview KPIs and a 6-row preview sample for an uploaded or sample dataset."""
    file_path, display_name = resolve_dataset_file(dataset_id, source)
    size_bytes = file_path.stat().st_size
    encoding = detect_file_encoding(file_path)

    try:
        overview = get_dataset_overview(file_path, preview_limit=6)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return {
        "id": dataset_id,
        "name": display_name,
        "source": source,
        "file_type": "CSV",
        "encoding": encoding,
        "size_bytes": size_bytes,
        "size_label": format_file_size(size_bytes),
        **overview,
    }


@router.get("/{dataset_id}/schema")
def dataset_schema(
    dataset_id: str,
    source: str = Query(default="upload", pattern="^(upload|sample)$"),
) -> dict:
    """Return column-type summary cards and schema table details for a dataset."""
    file_path, display_name = resolve_dataset_file(dataset_id, source)

    try:
        schema_data = get_dataset_schema(file_path)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return {
        "id": dataset_id,
        "name": display_name,
        "source": source,
        **schema_data,
    }


@router.get("/{dataset_id}/columns/{column_name}/stats")
def column_stats(
    dataset_id: str,
    column_name: str,
    source: str = Query(default="upload", pattern="^(upload|sample)$"),
) -> dict:
    """Return type-specific statistics for a single column in a dataset."""
    file_path, _ = resolve_dataset_file(dataset_id, source)

    try:
        return get_column_stats(file_path, column_name)
    except KeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.get("/{dataset_id}/quality")
def dataset_quality(
    dataset_id: str,
    source: str = Query(default="upload", pattern="^(upload|sample)$"),
) -> dict:
    """Run comprehensive data quality analysis on an uploaded or sample dataset."""
    file_path, display_name = resolve_dataset_file(dataset_id, source)

    try:
        quality_data = analyze_dataset_quality(file_path)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return {
        "id": dataset_id,
        "name": display_name,
        "source": source,
        **quality_data,
    }


@router.post("/{dataset_id}/visualize")
def visualize_dataset(
    dataset_id: str,
    body: VisualizationRequest,
    source: str = Query(default="upload", pattern="^(upload|sample)$"),
) -> dict:
    """Generate aggregated chart data for a dataset with optional filters."""
    file_path, display_name = resolve_dataset_file(dataset_id, source)

    try:
        viz_data = generate_visualization(
            file_path=file_path,
            chart_type=body.chart_type,
            x_column=body.x_column,
            y_column=body.y_column,
            aggregation=body.aggregation,
            bins=body.bins,
            filters=[f.model_dump() for f in body.filters],
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return {
        "id": dataset_id,
        "name": display_name,
        "source": source,
        **viz_data,
    }


@router.post("/{dataset_id}/explorer/query")
def explorer_query(
    dataset_id: str,
    body: ExplorerQueryRequest,
    source: str = Query(default="upload", pattern="^(upload|sample)$"),
) -> dict:
    """Query dataset rows with pagination, search, sorting, filters, or custom SQL."""
    file_path, display_name = resolve_dataset_file(dataset_id, source)

    try:
        result = query_dataset_explorer(
            file_path=file_path,
            page=body.page,
            page_size=body.page_size,
            search=body.search,
            sort_by=body.sort_by,
            sort_dir=body.sort_dir,
            filters=[f.model_dump() for f in body.filters],
            sql_query=body.sql_query,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return {
        "id": dataset_id,
        "name": display_name,
        "source": source,
        **result,
    }


@router.post("/{dataset_id}/explorer/export")
def explorer_export(
    dataset_id: str,
    body: ExplorerQueryRequest,
    source: str = Query(default="upload", pattern="^(upload|sample)$"),
):
    """Download filtered, sorted, or SQL-queried dataset rows as CSV."""
    file_path, display_name = resolve_dataset_file(dataset_id, source)

    try:
        csv_text = export_dataset_explorer_csv(
            file_path=file_path,
            search=body.search,
            sort_by=body.sort_by,
            sort_dir=body.sort_dir,
            filters=[f.model_dump() for f in body.filters],
            sql_query=body.sql_query,
            selected_columns=body.selected_columns,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    stem = display_name.rsplit(".", 1)[0]
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{stem}_filtered.csv"'},
    )


@router.get("/{dataset_id}/reports/health")
def dataset_health_report(
    dataset_id: str,
    source: str = Query(default="upload", pattern="^(upload|sample)$"),
) -> dict:
    """Generate the comprehensive One-Click Dataset Health Report."""
    file_path, display_name = resolve_dataset_file(dataset_id, source)
    try:
        return generate_health_report(file_path, display_name, source)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.get("/{dataset_id}/reports/html")
def download_health_report_html(
    dataset_id: str,
    source: str = Query(default="upload", pattern="^(upload|sample)$"),
):
    """Export the Dataset Health Report as a self-contained HTML file."""
    file_path, display_name = resolve_dataset_file(dataset_id, source)
    try:
        report = generate_health_report(file_path, display_name, source)
        html_doc = export_health_report_html(report)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    stem = display_name.rsplit(".", 1)[0]
    return Response(
        content=html_doc,
        media_type="text/html; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{stem}_health_report.html"'},
    )


@router.get("/{dataset_id}/reports/columns.csv")
def download_column_stats_csv(
    dataset_id: str,
    source: str = Query(default="upload", pattern="^(upload|sample)$"),
):
    """Export per-column schema and summary statistics as CSV."""
    file_path, display_name = resolve_dataset_file(dataset_id, source)
    try:
        csv_text = export_column_stats_csv(file_path)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    stem = display_name.rsplit(".", 1)[0]
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{stem}_column_stats.csv"'},
    )
