"""Read-only sample dataset listing, preview, and original file download endpoints."""

from typing import Annotated

from fastapi import APIRouter, Query
from fastapi.responses import FileResponse

from app.api.v1.schemas import SampleDatasetInfo, SampleDatasetPreviewResponse
from app.dependencies import CurrentUserDep, SettingsDep
from app.services.sample_service import (
    get_sample_download_asset,
    list_sample_datasets,
    preview_sample_dataset,
)

router = APIRouter(prefix="/samples", tags=["Sample Datasets"])


@router.get(
    "",
    response_model=list[SampleDatasetInfo],
    summary="List static read-only sample datasets across CSV, XLSX, XLS, and JSON",
)
async def get_sample_datasets(
    current_user: CurrentUserDep,
    settings: SettingsDep,
) -> list[SampleDatasetInfo]:
    """Return descriptors for preview-only sample files without modifying user state."""
    del current_user
    return list_sample_datasets(settings)


@router.get(
    "/{sample_id}/preview",
    response_model=SampleDatasetPreviewResponse,
    summary="Preview a static sample dataset without importing it into workspace",
)
async def get_sample_dataset_preview(
    sample_id: str,
    current_user: CurrentUserDep,
    settings: SettingsDep,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 25,
) -> SampleDatasetPreviewResponse:
    """Parse and profile the selected sample file in memory with zero database writes."""
    del current_user
    return preview_sample_dataset(
        sample_id,
        settings,
        offset=offset,
        limit=limit,
    )


@router.get(
    "/{sample_id}/download",
    summary="Download the original static sample file preserving filename and format",
)
async def download_sample_dataset(
    sample_id: str,
    current_user: CurrentUserDep,
    settings: SettingsDep,
) -> FileResponse:
    """Stream original static sample file bytes as an attachment without DB mutation."""
    del current_user
    file_path, filename, media_type = get_sample_download_asset(sample_id, settings)
    return FileResponse(
        path=file_path,
        media_type=media_type,
        filename=filename,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )
