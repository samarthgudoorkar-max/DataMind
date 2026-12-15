"""Shared FastAPI dependency providers for settings, database sessions, and auth."""

from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.core.exceptions import AuthenticationError
from app.core.security import AuthenticatedUser, verify_jwt_token
from app.database.models import User
from app.database.session import get_db_session

_bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AuthenticatedUser:
    """Extract and cryptographically verify the caller's Bearer JWT."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AuthenticationError("Missing or invalid Authorization Bearer header.")
    return verify_jwt_token(credentials.credentials, settings)


async def get_current_db_user(
    auth_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_session)],
) -> User:
    """Resolve the verified JWT identity to a persisted PostgreSQL User record."""
    result = await db.execute(select(User).where(User.id == auth_user.id))
    user = result.scalar_one_or_none()
    if user is not None:
        return user

    email = auth_user.email or f"{auth_user.id}@auth.datamind.local"
    user = User(
        id=auth_user.id,
        email=email,
        display_name=auth_user.display_name,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


SettingsDep = Annotated[Settings, Depends(get_settings)]
DbSessionDep = Annotated[AsyncSession, Depends(get_db_session)]
CurrentUserDep = Annotated[AuthenticatedUser, Depends(get_current_user)]
CurrentDbUserDep = Annotated[User, Depends(get_current_db_user)]
