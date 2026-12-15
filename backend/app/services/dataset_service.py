"""Dataset ingestion, persistence, listing, preview, and deletion services."""

from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.schemas import (
    DatasetDetailResponse,
    DatasetPreviewResponse,
    DatasetProfileSchema,
    DatasetSummary,
    DatasetVersionSummary,
)
from app.config import Settings
from app.core.exceptions import ConflictError, NotFoundError, ValidationError
from app.core.security import AuthenticatedUser, assert_resource_owner
from app.database.models import AnalysisJob, AuditLog, Dataset, DatasetVersion
from app.ingestion.parser import parse_dataset_bytes, parse_validated_upload
from app.ingestion.storage import StorageBackend, build_storage_key
from app.ingestion.validator import inspect_and_validate_upload
from app.profiling.profiler import dataframe_to_preview_rows, profile_dataframe

_CHUNK_SIZE = 1024 * 1024  # 1 MiB streaming cap check

_CONTENT_TYPES = {
    "csv": "text/csv",
    "json": "application/json",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "xls": "application/vnd.ms-excel",
}


async def _read_bounded_upload(file: UploadFile, max_bytes: int) -> bytes:
    """Read an uploaded stream in bounded chunks to prevent memory exhaustion."""
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(_CHUNK_SIZE)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise ValidationError(
                f"File exceeds the {max_bytes // (1024 * 1024)} MB upload size limit."
            )
        chunks.append(chunk)
    return b"".join(chunks)


def _to_dataset_summary(
    dataset: Dataset,
    active_version: DatasetVersion | None = None,
) -> DatasetSummary:
    schema_json: dict[str, Any] = active_version.schema_json if active_version else {}
    quality_score = schema_json.get("quality_score")
    return DatasetSummary(
        id=dataset.id,
        name=dataset.name,
        description=dataset.description,
        format=dataset.format,
        row_count=dataset.row_count,
        column_count=dataset.column_count,
        file_size_bytes=active_version.file_size_bytes if active_version else 0,
        quality_score=float(quality_score) if quality_score is not None else None,
        active_version_id=dataset.active_version_id,
        last_analyzed_at=dataset.last_analyzed_at,
        created_at=dataset.created_at,
    )


async def upload_and_profile_dataset(
    db: AsyncSession,
    storage: StorageBackend,
    settings: Settings,
    *,
    owner_id: UUID,
    file: UploadFile,
    name: str | None = None,
    description: str | None = None,
    allow_duplicate: bool = False,
) -> DatasetDetailResponse:
    """Validate, parse, profile, store, and register a newly uploaded dataset."""
    raw_bytes = await _read_bounded_upload(file, settings.max_upload_size_bytes)
    validated = inspect_and_validate_upload(
        filename=file.filename,
        raw_bytes=raw_bytes,
        settings=settings,
    )

    if not allow_duplicate:
        duplicate_stmt = (
            select(Dataset)
            .join(DatasetVersion, DatasetVersion.dataset_id == Dataset.id)
            .where(
                Dataset.owner_id == owner_id,
                DatasetVersion.file_hash == validated.file_hash,
            )
            .order_by(Dataset.created_at.desc())
            .limit(1)
        )
        existing_dup = (await db.execute(duplicate_stmt)).scalar_one_or_none()
        if existing_dup is not None:
            raise ConflictError(
                f"This exact file was already uploaded as '{existing_dup.name}'.",
                error_code="DUPLICATE_DATASET",
                details={
                    "existing_dataset_id": str(existing_dup.id),
                    "existing_dataset_name": existing_dup.name,
                },
            )

    parsed = parse_validated_upload(validated, max_rows=settings.MAX_DATASET_ROWS)
    profile = profile_dataframe(
        parsed.dataframe,
        encoding=parsed.encoding,
        delimiter=parsed.delimiter,
    )

    dataset_id = uuid4()
    version_id = uuid4()
    now = datetime.now(UTC)
    display_name = (name or Path(validated.filename).stem or "Untitled Dataset").strip()[:255]
    storage_key = build_storage_key(
        owner_id=owner_id,
        dataset_id=dataset_id,
        version_number=1,
        filename=validated.filename,
    )
    content_type = _CONTENT_TYPES.get(validated.detected_format, "application/octet-stream")

    persisted_key = storage.save_bytes(storage_key, validated.raw_bytes, content_type)
    try:
        dataset = Dataset(
            id=dataset_id,
            owner_id=owner_id,
            name=display_name,
            description=description.strip() if description else None,
            format=validated.detected_format,
            row_count=profile["row_count"],
            column_count=profile["column_count"],
            last_analyzed_at=now,
            active_version_id=None,
        )
        db.add(dataset)
        await db.flush()

        version = DatasetVersion(
            id=version_id,
            dataset_id=dataset.id,
            version_number=1,
            storage_path=persisted_key,
            file_hash=validated.file_hash,
            file_size_bytes=validated.file_size_bytes,
            schema_json=profile,
        )
        db.add(version)
        await db.flush()

        dataset.active_version_id = version.id

        job = AnalysisJob(
            owner_id=owner_id,
            dataset_id=dataset.id,
            job_type="ingestion_profile",
            status="completed",
            progress=100.0,
            result_json={
                "dataset_name": dataset.name,
                "row_count": profile["row_count"],
                "column_count": profile["column_count"],
                "quality_score": profile["quality_score"],
            },
        )
        db.add(job)
        db.add(
            AuditLog(
                owner_id=owner_id,
                action="dataset.uploaded",
                resource_type="dataset",
                resource_id=str(dataset.id),
            )
        )
        await db.commit()
    except Exception:
        await db.rollback()
        storage.delete_object(persisted_key)
        raise

    await db.refresh(dataset)
    await db.refresh(version)

    return DatasetDetailResponse(
        dataset=_to_dataset_summary(dataset, version),
        versions=[DatasetVersionSummary.model_validate(version)],
        profile=DatasetProfileSchema.model_validate(profile),
    )


async def list_user_datasets(db: AsyncSession, owner_id: UUID) -> list[DatasetSummary]:
    """List all datasets belonging to the authenticated user."""
    stmt = (
        select(Dataset)
        .options(selectinload(Dataset.versions))
        .where(Dataset.owner_id == owner_id)
        .order_by(Dataset.created_at.desc())
    )
    datasets = (await db.execute(stmt)).scalars().all()
    summaries: list[DatasetSummary] = []
    for ds in datasets:
        active = next(
            (v for v in ds.versions if v.id == ds.active_version_id),
            ds.versions[-1] if ds.versions else None,
        )
        summaries.append(_to_dataset_summary(ds, active))
    return summaries


async def _get_owned_dataset(
    db: AsyncSession,
    dataset_id: UUID,
    current_user: AuthenticatedUser,
) -> Dataset:
    stmt = (
        select(Dataset)
        .options(selectinload(Dataset.versions))
        .where(Dataset.id == dataset_id)
    )
    dataset = (await db.execute(stmt)).scalar_one_or_none()
    if dataset is None:
        raise NotFoundError("Dataset not found.")
    assert_resource_owner(dataset.owner_id, current_user)
    return dataset


def _resolve_active_version(dataset: Dataset) -> DatasetVersion:
    active = next(
        (v for v in dataset.versions if v.id == dataset.active_version_id),
        dataset.versions[-1] if dataset.versions else None,
    )
    if active is None:
        raise NotFoundError("No active version exists for this dataset.")
    return active


async def get_dataset_detail(
    db: AsyncSession,
    *,
    dataset_id: UUID,
    current_user: AuthenticatedUser,
) -> DatasetDetailResponse:
    """Fetch dataset metadata, versions, and stored Python profile."""
    dataset = await _get_owned_dataset(db, dataset_id, current_user)
    active = _resolve_active_version(dataset)
    profile = (
        DatasetProfileSchema.model_validate(active.schema_json)
        if active.schema_json
        else None
    )
    return DatasetDetailResponse(
        dataset=_to_dataset_summary(dataset, active),
        versions=[DatasetVersionSummary.model_validate(v) for v in dataset.versions],
        profile=profile,
    )


async def get_dataset_preview(
    db: AsyncSession,
    storage: StorageBackend,
    settings: Settings,
    *,
    dataset_id: UUID,
    current_user: AuthenticatedUser,
    offset: int = 0,
    limit: int = 50,
) -> DatasetPreviewResponse:
    """Parse stored dataset bytes in Python and return bounded preview rows."""
    dataset = await _get_owned_dataset(db, dataset_id, current_user)
    active = _resolve_active_version(dataset)

    bounded_limit = max(1, min(limit, settings.MAX_PREVIEW_ROWS))
    bounded_offset = max(0, offset)

    raw_bytes = storage.read_bytes(active.storage_path)
    schema = active.schema_json or {}
    parsed = parse_dataset_bytes(
        raw_bytes=raw_bytes,
        detected_format=dataset.format,
        encoding=schema.get("encoding"),
        delimiter=schema.get("delimiter"),
        max_rows=settings.MAX_DATASET_ROWS,
    )
    rows = dataframe_to_preview_rows(
        parsed.dataframe,
        offset=bounded_offset,
        limit=bounded_limit,
    )
    profile = DatasetProfileSchema.model_validate(schema) if schema else None

    return DatasetPreviewResponse(
        dataset_id=dataset.id,
        name=dataset.name,
        format=dataset.format,
        total_rows=int(len(parsed.dataframe)),
        offset=bounded_offset,
        limit=bounded_limit,
        columns=[str(c) for c in parsed.dataframe.columns],
        rows=rows,
        profile=profile,
    )


async def reprofile_dataset(
    db: AsyncSession,
    storage: StorageBackend,
    settings: Settings,
    *,
    dataset_id: UUID,
    current_user: AuthenticatedUser,
) -> DatasetDetailResponse:
    """Re-run Python profiling against the stored active version."""
    dataset = await _get_owned_dataset(db, dataset_id, current_user)
    active = _resolve_active_version(dataset)
    raw_bytes = storage.read_bytes(active.storage_path)
    existing_schema = active.schema_json or {}
    parsed = parse_dataset_bytes(
        raw_bytes=raw_bytes,
        detected_format=dataset.format,
        encoding=existing_schema.get("encoding"),
        delimiter=existing_schema.get("delimiter"),
        max_rows=settings.MAX_DATASET_ROWS,
    )
    profile = profile_dataframe(
        parsed.dataframe,
        encoding=parsed.encoding,
        delimiter=parsed.delimiter,
    )
    active.schema_json = profile
    dataset.row_count = profile["row_count"]
    dataset.column_count = profile["column_count"]
    dataset.last_analyzed_at = datetime.now(UTC)
    db.add(
        AnalysisJob(
            owner_id=current_user.id,
            dataset_id=dataset.id,
            job_type="profile",
            status="completed",
            progress=100.0,
            result_json={
                "dataset_name": dataset.name,
                "quality_score": profile["quality_score"],
            },
        )
    )
    await db.commit()
    await db.refresh(dataset)
    await db.refresh(active)

    return DatasetDetailResponse(
        dataset=_to_dataset_summary(dataset, active),
        versions=[DatasetVersionSummary.model_validate(v) for v in dataset.versions],
        profile=DatasetProfileSchema.model_validate(profile),
    )


async def delete_user_dataset(
    db: AsyncSession,
    storage: StorageBackend,
    *,
    dataset_id: UUID,
    current_user: AuthenticatedUser,
) -> None:
    """Delete a dataset owned by the current user along with stored artifacts."""
    dataset = await _get_owned_dataset(db, dataset_id, current_user)
    storage_keys = [v.storage_path for v in dataset.versions]

    db.add(
        AuditLog(
            owner_id=current_user.id,
            action="dataset.deleted",
            resource_type="dataset",
            resource_id=str(dataset.id),
        )
    )
    await db.delete(dataset)
    await db.commit()

    for key in storage_keys:
        storage.delete_object(key)
