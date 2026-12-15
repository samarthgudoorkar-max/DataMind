"""Dataset upload, listing, detail, profiling, preview, and deletion endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, Query, UploadFile, status

from app.api.v1.schemas import (
    DatasetDetailResponse,
    DatasetPreviewResponse,
    DatasetSummary,
)
from app.dependencies import (
    CurrentDbUserDep,
    CurrentUserDep,
    DbSessionDep,
    SettingsDep,
)
from app.ingestion.storage import get_storage_backend
from app.services.dataset_service import (
    delete_user_dataset,
    get_dataset_detail,
    get_dataset_preview,
    list_user_datasets,
    reprofile_dataset,
    upload_and_profile_dataset,
)

router = APIRouter(prefix="/datasets", tags=["Datasets"])


@router.post(
    "/upload",
    response_model=DatasetDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload and profile a CSV, Excel, or JSON dataset",
)
async def upload_dataset(
    file: Annotated[UploadFile, File(...)],
    current_user: CurrentDbUserDep,
    db: DbSessionDep,
    settings: SettingsDep,
    name: Annotated[str | None, Form()] = None,
    description: Annotated[str | None, Form()] = None,
    allow_duplicate: Annotated[bool, Form()] = False,
) -> DatasetDetailResponse:
    """Ingest, validate, profile, and persist an uploaded dataset using multipart/form-data."""
    storage = get_storage_backend(settings)
    return await upload_and_profile_dataset(
        db,
        storage,
        settings,
        owner_id=current_user.id,
        file=file,
        name=name,
        description=description,
        allow_duplicate=allow_duplicate,
    )


@router.get(
    "",
    response_model=list[DatasetSummary],
    summary="List datasets owned by the current user",
)
async def list_datasets(
    current_user: CurrentDbUserDep,
    db: DbSessionDep,
) -> list[DatasetSummary]:
    """Return user-scoped datasets ordered by most recently created."""
    return await list_user_datasets(db, current_user.id)


@router.get(
    "/{dataset_id}",
    response_model=DatasetDetailResponse,
    summary="Fetch dataset metadata, versions, and statistical profile",
)
async def fetch_dataset_detail(
    dataset_id: UUID,
    current_user: CurrentUserDep,
    db: DbSessionDep,
) -> DatasetDetailResponse:
    """Return dataset details after verifying resource ownership."""
    return await get_dataset_detail(
        db,
        dataset_id=dataset_id,
        current_user=current_user,
    )


@router.get(
    "/{dataset_id}/preview",
    response_model=DatasetPreviewResponse,
    summary="Preview rows parsed from stored dataset artifact",
)
async def preview_dataset(
    dataset_id: UUID,
    current_user: CurrentUserDep,
    db: DbSessionDep,
    settings: SettingsDep,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> DatasetPreviewResponse:
    """Return real parsed rows and schema for the requested dataset."""
    storage = get_storage_backend(settings)
    return await get_dataset_preview(
        db,
        storage,
        settings,
        dataset_id=dataset_id,
        current_user=current_user,
        offset=offset,
        limit=limit,
    )


@router.post(
    "/{dataset_id}/profile",
    response_model=DatasetDetailResponse,
    summary="Re-run statistical profiling on the dataset",
)
async def profile_dataset_endpoint(
    dataset_id: UUID,
    current_user: CurrentUserDep,
    db: DbSessionDep,
    settings: SettingsDep,
) -> DatasetDetailResponse:
    """Recompute Python statistical profiling on the dataset's active version."""
    storage = get_storage_backend(settings)
    return await reprofile_dataset(
        db,
        storage,
        settings,
        dataset_id=dataset_id,
        current_user=current_user,
    )


@router.delete(
    "/{dataset_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a dataset and its stored versions",
)
async def remove_dataset(
    dataset_id: UUID,
    current_user: CurrentUserDep,
    db: DbSessionDep,
    settings: SettingsDep,
) -> None:
    """Delete dataset metadata and stored files owned by the current user."""
    storage = get_storage_backend(settings)
    await delete_user_dataset(
        db,
        storage,
        dataset_id=dataset_id,
        current_user=current_user,
    )
