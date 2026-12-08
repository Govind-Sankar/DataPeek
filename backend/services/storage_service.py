import re
import time
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status

from core.config import (
    ALLOWED_EXTENSIONS,
    DATASETS_DIR,
    MAX_UPLOAD_SIZE_BYTES,
    SAMPLES_DIR,
    UPLOAD_CHUNK_SIZE,
    UPLOAD_TTL_SECONDS,
)


def ensure_storage_dirs() -> None:
    """Create storage/datasets and storage/datasets/samples if they do not exist."""
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    SAMPLES_DIR.mkdir(parents=True, exist_ok=True)


def cleanup_expired_uploads(ttl_seconds: int = UPLOAD_TTL_SECONDS) -> int:
    """
    Delete user-uploaded CSV files in storage/datasets/ older than `ttl_seconds`.
    Sample datasets in storage/datasets/samples/ are never touched.
    Returns the number of removed files.
    """
    if ttl_seconds <= 0 or not DATASETS_DIR.exists():
        return 0

    cutoff = time.time() - ttl_seconds
    removed = 0
    for path in DATASETS_DIR.glob("*__*.csv"):
        if not path.is_file():
            continue
        try:
            if path.stat().st_mtime < cutoff:
                path.unlink(missing_ok=True)
                removed += 1
        except OSError:
            continue
    return removed


def format_file_size(size_bytes: int) -> str:
    """Format byte count into a human-readable string (e.g., '14.2 MB')."""
    if size_bytes < 1024:
        return f"{size_bytes} B"
    units = ["KB", "MB", "GB", "TB"]
    value = float(size_bytes) / 1024.0
    unit_idx = 0
    while value >= 1024.0 and unit_idx < len(units) - 1:
        value /= 1024.0
        unit_idx += 1
    return f"{value:.1f} {units[unit_idx]}"


def sanitize_filename(filename: str) -> str:
    """Strip directory parts and normalize unsafe characters in an uploaded filename."""
    raw_name = Path(filename).name
    stem = Path(raw_name).stem
    suffix = Path(raw_name).suffix.lower()
    safe_stem = re.sub(r"[^A-Za-z0-9._-]+", "_", stem).strip("._") or "dataset"
    return f"{safe_stem}{suffix}"


def validate_csv_extension(filename: str | None) -> None:
    """Ensure the provided filename has an allowed .csv extension."""
    if not filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing filename.",
        )
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .csv files are supported.",
        )


async def save_uploaded_csv(upload_file: UploadFile) -> tuple[str, str, Path, int]:
    """
    Stream an uploaded CSV file to storage/datasets/, enforcing the 50 MB limit.
    Returns (dataset_id, original_safe_name, stored_path, size_bytes).
    """
    ensure_storage_dirs()
    cleanup_expired_uploads()
    validate_csv_extension(upload_file.filename)

    safe_name = sanitize_filename(upload_file.filename or "dataset.csv")
    dataset_id = uuid4().hex[:8]
    stored_name = f"{dataset_id}__{safe_name}"
    stored_path = DATASETS_DIR / stored_name

    total_bytes = 0
    try:
        with stored_path.open("wb") as out_file:
            while True:
                chunk = await upload_file.read(UPLOAD_CHUNK_SIZE)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > MAX_UPLOAD_SIZE_BYTES:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail="File exceeds the 50 MB maximum upload limit.",
                    )
                out_file.write(chunk)
    except Exception:
        if stored_path.exists():
            stored_path.unlink(missing_ok=True)
        raise

    if total_bytes == 0:
        stored_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded CSV file is empty.",
        )

    return dataset_id, safe_name, stored_path, total_bytes


def list_sample_files() -> list[Path]:
    """Return sorted CSV files located in storage/datasets/samples/."""
    ensure_storage_dirs()
    return sorted(
        path
        for path in SAMPLES_DIR.iterdir()
        if path.is_file() and path.suffix.lower() in ALLOWED_EXTENSIONS
    )


def get_sample_file(sample_id: str) -> Path:
    """Resolve a sample dataset by stem id without allowing path traversal."""
    ensure_storage_dirs()
    if not re.fullmatch(r"[A-Za-z0-9._-]+", sample_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid sample dataset identifier.",
        )
    candidate = SAMPLES_DIR / f"{sample_id}.csv"
    if not candidate.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sample dataset '{sample_id}' not found.",
        )
    return candidate


def get_uploaded_file(dataset_id: str) -> tuple[Path, str]:
    """Resolve an uploaded dataset by id prefix without allowing path traversal."""
    ensure_storage_dirs()
    if not re.fullmatch(r"[A-Za-z0-9._-]+", dataset_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset identifier.",
        )
    matches = sorted(DATASETS_DIR.glob(f"{dataset_id}__*.csv"))
    if not matches:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Uploaded dataset '{dataset_id}' not found.",
        )
    path = matches[0]
    original_name = path.name.split("__", 1)[1] if "__" in path.name else path.name
    return path, original_name


def resolve_dataset_file(dataset_id: str, source: str) -> tuple[Path, str]:
    """Resolve a dataset file path and display name from either samples or uploads."""
    if source == "sample":
        path = get_sample_file(dataset_id)
        return path, path.name
    if source == "upload":
        return get_uploaded_file(dataset_id)
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid dataset source. Must be 'sample' or 'upload'.",
    )


def detect_file_encoding(file_path: Path) -> str:
    """Detect common text encodings from a small file prefix."""
    with file_path.open("rb") as f:
        sample = f.read(65536)
    if sample.startswith(b"\xef\xbb\xbf"):
        return "UTF-8 (BOM)"
    if sample.startswith((b"\xff\xfe", b"\xfe\xff")):
        return "UTF-16"
    try:
        sample.decode("utf-8")
        return "UTF-8"
    except UnicodeDecodeError:
        return "Latin-1"

