"""Read-only sample dataset discovery, download, Python parsing, and statistical preview service."""

from dataclasses import dataclass
from pathlib import Path

from app.api.v1.schemas import (
    DatasetProfileSchema,
    SampleDatasetInfo,
    SampleDatasetPreviewResponse,
)
from app.config import Settings
from app.core.exceptions import NotFoundError
from app.ingestion.parser import parse_validated_upload
from app.ingestion.validator import inspect_and_validate_upload
from app.profiling.profiler import dataframe_to_preview_rows, profile_dataframe

_MEDIA_TYPES: dict[str, str] = {
    "csv": "text/csv; charset=utf-8",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "xls": "application/vnd.ms-excel",
    "json": "application/json; charset=utf-8",
}


@dataclass(frozen=True, slots=True)
class _SampleAssetSpec:
    id: str
    filename: str
    format: str
    title: str
    description: str


_SAMPLE_SPECS: tuple[_SampleAssetSpec, ...] = (
    _SampleAssetSpec(
        id="retail-sales-csv",
        filename="retail_sales_sample.csv",
        format="csv",
        title="Retail Sales Sample (CSV)",
        description=(
            "500 retail transactions across 11 columns with regional categories, "
            "dates, missing discounts, duplicates, and bulk order outliers."
        ),
    ),
    _SampleAssetSpec(
        id="retail-sales-xlsx",
        filename="retail_sales_sample.xlsx",
        format="xlsx",
        title="Retail Sales Sample (XLSX)",
        description=(
            "Modern Excel workbook containing the same 500-row, 11-column retail "
            "sales dataset for OpenXML spreadsheet preview."
        ),
    ),
    _SampleAssetSpec(
        id="retail-sales-xls",
        filename="retail_sales_sample.xls",
        format="xls",
        title="Retail Sales Sample (XLS)",
        description=(
            "Legacy Excel 97–2003 (.xls) workbook containing the same 500-row, "
            "11-column retail sales dataset."
        ),
    ),
    _SampleAssetSpec(
        id="retail-sales-json",
        filename="retail_sales_sample.json",
        format="json",
        title="Retail Sales Sample (JSON)",
        description=(
            "Structured JSON array containing the same 500-row, 11-column retail "
            "sales records with null fields preserved."
        ),
    ),
)

_SAMPLE_BY_ID: dict[str, _SampleAssetSpec] = {spec.id: spec for spec in _SAMPLE_SPECS}


def _resolve_sample_path(sample_id: str, settings: Settings) -> tuple[_SampleAssetSpec, Path]:
    spec = _SAMPLE_BY_ID.get(sample_id)
    if spec is None:
        raise NotFoundError("Sample dataset not found.")
    sample_dir = settings.resolved_sample_datasets_dir
    target = (sample_dir / spec.filename).resolve()
    if not target.is_relative_to(sample_dir) or not target.is_file():
        raise NotFoundError(f"Sample dataset '{spec.filename}' is not available.")
    return spec, target


def get_sample_download_asset(
    sample_id: str,
    settings: Settings,
) -> tuple[Path, str, str]:
    """Return the verified disk path, original filename, and media type for download."""
    spec, target = _resolve_sample_path(sample_id, settings)
    media_type = _MEDIA_TYPES.get(spec.format, "application/octet-stream")
    return target, spec.filename, media_type


def list_sample_datasets(settings: Settings) -> list[SampleDatasetInfo]:
    """Return metadata descriptors for all static read-only sample files."""
    sample_dir = settings.resolved_sample_datasets_dir
    items: list[SampleDatasetInfo] = []
    for spec in _SAMPLE_SPECS:
        target = (sample_dir / spec.filename).resolve()
        if target.is_relative_to(sample_dir) and target.is_file():
            items.append(
                SampleDatasetInfo(
                    id=spec.id,
                    filename=spec.filename,
                    format=spec.format,
                    title=spec.title,
                    description=spec.description,
                    file_size_bytes=target.stat().st_size,
                )
            )
    return items


def preview_sample_dataset(
    sample_id: str,
    settings: Settings,
    *,
    offset: int = 0,
    limit: int = 50,
) -> SampleDatasetPreviewResponse:
    """Parse and profile a static sample file strictly in memory without touching the database."""
    spec, target = _resolve_sample_path(sample_id, settings)
    raw_bytes = target.read_bytes()
    validated = inspect_and_validate_upload(
        filename=spec.filename,
        raw_bytes=raw_bytes,
        settings=settings,
    )
    parsed = parse_validated_upload(validated, max_rows=settings.MAX_DATASET_ROWS)
    profile = profile_dataframe(
        parsed.dataframe,
        encoding=parsed.encoding,
        delimiter=parsed.delimiter,
    )

    bounded_limit = max(1, min(limit, settings.MAX_PREVIEW_ROWS))
    bounded_offset = max(0, offset)
    rows = dataframe_to_preview_rows(
        parsed.dataframe,
        offset=bounded_offset,
        limit=bounded_limit,
    )

    return SampleDatasetPreviewResponse(
        sample_id=spec.id,
        filename=spec.filename,
        format=spec.format,
        title=spec.title,
        description=spec.description,
        file_size_bytes=len(raw_bytes),
        total_rows=int(len(parsed.dataframe)),
        column_count=int(len(parsed.dataframe.columns)),
        offset=bounded_offset,
        limit=bounded_limit,
        columns=[str(c) for c in parsed.dataframe.columns],
        rows=rows,
        profile=DatasetProfileSchema.model_validate(profile),
    )
