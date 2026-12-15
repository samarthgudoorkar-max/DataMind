"""Health probe service checking PostgreSQL, storage, auth, and AI configuration."""

from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.schemas import (
    AIProviderHealthStatus,
    AuthHealthStatus,
    DatabaseHealthStatus,
    HealthChecks,
    HealthResponse,
    PlatformLimits,
    StorageHealthStatus,
)
from app.config import Settings
from app.database.session import check_database_health


async def build_health_report(session: AsyncSession, settings: Settings) -> HealthResponse:
    """Collect real runtime health diagnostics across infrastructure dependencies."""
    db_up, latency_ms, db_error = await check_database_health(session)

    storage_configured = (
        settings.is_supabase_storage_configured
        if settings.STORAGE_BACKEND == "supabase"
        else True
    )

    overall_status = "healthy" if db_up else "degraded"

    return HealthResponse(
        status=overall_status,
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        timestamp=datetime.now(UTC),
        checks=HealthChecks(
            database=DatabaseHealthStatus(
                status="up" if db_up else "down",
                latency_ms=latency_ms,
                error=db_error,
            ),
            storage=StorageHealthStatus(
                backend=settings.STORAGE_BACKEND,
                configured=storage_configured,
                bucket=settings.SUPABASE_STORAGE_BUCKET,
            ),
            ai=AIProviderHealthStatus(
                model=settings.OPENROUTER_MODEL,
                configured=settings.is_openrouter_configured,
            ),
            auth=AuthHealthStatus(
                configured=settings.is_supabase_auth_configured,
            ),
        ),
        limits=PlatformLimits(
            max_upload_size_mb=settings.MAX_UPLOAD_SIZE_MB,
            max_dataset_rows=settings.MAX_DATASET_ROWS,
            max_preview_rows=settings.MAX_PREVIEW_ROWS,
        ),
    )
