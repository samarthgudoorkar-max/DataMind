"""System capability discovery endpoints."""

from fastapi import APIRouter

from app.api.v1.schemas import SystemCapabilitiesResponse
from app.dependencies import SettingsDep
from app.services.system_service import get_system_capabilities

router = APIRouter(prefix="/system", tags=["System"])


@router.get(
    "/capabilities",
    response_model=SystemCapabilitiesResponse,
    summary="List platform modules and runtime limits",
)
async def list_system_capabilities(settings: SettingsDep) -> SystemCapabilitiesResponse:
    """Return authoritative module statuses and active safety bounds."""
    return get_system_capabilities(settings)
