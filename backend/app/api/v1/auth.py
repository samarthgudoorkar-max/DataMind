"""Authentication endpoints: signup, login, current user, and logout audit."""

from fastapi import APIRouter, status

from app.api.v1.schemas import (
    AuthTokenResponse,
    AuthUserResponse,
    LoginRequest,
    SignupRequest,
)
from app.database.models import AuditLog
from app.dependencies import CurrentDbUserDep, DbSessionDep, SettingsDep
from app.services.auth_service import authenticate_user, register_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/signup",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new DataMind user",
)
async def signup(
    payload: SignupRequest,
    db: DbSessionDep,
    settings: SettingsDep,
) -> AuthTokenResponse:
    """Create a user account and issue a signed Bearer JWT."""
    return await register_user(
        db,
        settings,
        email=payload.email,
        password=payload.password,
        display_name=payload.display_name,
    )


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    summary="Sign in with email and password",
)
async def login(
    payload: LoginRequest,
    db: DbSessionDep,
    settings: SettingsDep,
) -> AuthTokenResponse:
    """Verify credentials and issue a signed Bearer JWT."""
    return await authenticate_user(
        db,
        settings,
        email=payload.email,
        password=payload.password,
    )


@router.get(
    "/me",
    response_model=AuthUserResponse,
    summary="Get the currently authenticated user",
)
async def get_me(current_user: CurrentDbUserDep) -> AuthUserResponse:
    """Return verified profile metadata for the current Bearer token holder."""
    return AuthUserResponse.model_validate(current_user)


@router.post(
    "/logout",
    summary="Record user logout event",
)
async def logout(
    current_user: CurrentDbUserDep,
    db: DbSessionDep,
) -> dict[str, str]:
    """Record logout in audit logs; client discards Bearer token."""
    db.add(
        AuditLog(
            owner_id=current_user.id,
            action="user.logout",
            resource_type="user",
            resource_id=str(current_user.id),
        )
    )
    await db.commit()
    return {"status": "signed_out"}
