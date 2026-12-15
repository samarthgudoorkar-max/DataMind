"""Health, liveness, and readiness endpoints."""

from fastapi import APIRouter, Response, status

from app.api.v1.schemas import HealthResponse, LivenessResponse, ReadinessResponse
from app.database.session import check_database_health
from app.dependencies import DbSessionDep, SettingsDep
from app.services.health_service import build_health_report

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("", response_model=HealthResponse, summary="Comprehensive API and dependency health")
async def get_health(db: DbSessionDep, settings: SettingsDep) -> HealthResponse:
    """Inspect database connectivity, storage backend, AI configuration, and limits."""
    return await build_health_report(db, settings)


@router.get("/live", response_model=LivenessResponse, summary="Process liveness probe")
async def get_liveness() -> LivenessResponse:
    """Confirm the FastAPI process is responsive."""
    return LivenessResponse(status="alive")


@router.get("/ready", response_model=ReadinessResponse, summary="Database readiness probe")
async def get_readiness(db: DbSessionDep, response: Response) -> ReadinessResponse:
    """Verify PostgreSQL connectivity before accepting analytical traffic."""
    db_up, latency_ms, _ = await check_database_health(db)
    if not db_up:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return ReadinessResponse(status="not_ready", database_latency_ms=None)
    return ReadinessResponse(status="ready", database_latency_ms=latency_ms)
