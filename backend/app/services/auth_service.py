"""Authentication service handling local PostgreSQL user registration and sign-in."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.schemas import AuthTokenResponse, AuthUserResponse
from app.config import Settings
from app.core.exceptions import AuthenticationError, ConflictError
from app.core.security import hash_password, issue_access_token, verify_password
from app.database.models import AuditLog, User


async def register_user(
    db: AsyncSession,
    settings: Settings,
    *,
    email: str,
    password: str,
    display_name: str | None,
) -> AuthTokenResponse:
    """Create a new user with scrypt-hashed password and return a signed JWT."""
    existing = (
        await db.execute(select(User).where(User.email == email))
    ).scalar_one_or_none()
    if existing is not None:
        raise ConflictError(
            "An account with this email already exists.",
            error_code="EMAIL_ALREADY_REGISTERED",
        )

    fallback_name = email.split("@")[0].replace(".", " ").title()
    user = User(
        email=email,
        display_name=display_name or fallback_name,
        password_hash=hash_password(password),
    )
    db.add(user)
    await db.flush()

    db.add(
        AuditLog(
            owner_id=user.id,
            action="user.signup",
            resource_type="user",
            resource_id=str(user.id),
        )
    )
    await db.commit()
    await db.refresh(user)

    token = issue_access_token(
        user_id=user.id,
        email=user.email,
        display_name=user.display_name,
        settings=settings,
    )
    return AuthTokenResponse(
        access_token=token,
        expires_in=settings.LOCAL_JWT_EXPIRE_MINUTES * 60,
        user=AuthUserResponse.model_validate(user),
    )


async def authenticate_user(
    db: AsyncSession,
    settings: Settings,
    *,
    email: str,
    password: str,
) -> AuthTokenResponse:
    """Verify user credentials against PostgreSQL and return a signed JWT."""
    user = (
        await db.execute(select(User).where(User.email == email))
    ).scalar_one_or_none()
    if user is None or not verify_password(password, user.password_hash):
        raise AuthenticationError("Invalid email or password.")

    db.add(
        AuditLog(
            owner_id=user.id,
            action="user.login",
            resource_type="user",
            resource_id=str(user.id),
        )
    )
    await db.commit()

    token = issue_access_token(
        user_id=user.id,
        email=user.email,
        display_name=user.display_name,
        settings=settings,
    )
    return AuthTokenResponse(
        access_token=token,
        expires_in=settings.LOCAL_JWT_EXPIRE_MINUTES * 60,
        user=AuthUserResponse.model_validate(user),
    )
