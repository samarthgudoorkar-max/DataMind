"""Authenticated dashboard summary endpoint."""

from fastapi import APIRouter

from app.api.v1.schemas import DashboardOverviewResponse
from app.dependencies import CurrentDbUserDep, DbSessionDep
from app.services.dashboard_service import get_user_dashboard_overview

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get(
    "/overview",
    response_model=DashboardOverviewResponse,
    summary="Fetch authenticated user's persisted overview telemetry",
)
async def get_dashboard_overview(
    current_user: CurrentDbUserDep,
    db: DbSessionDep,
) -> DashboardOverviewResponse:
    """Return real database-backed counts and recent activity scoped to the verified user."""
    return await get_user_dashboard_overview(db, current_user)
