"""Shared pytest fixtures for unit, integration, and security tests."""

from collections.abc import AsyncGenerator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import UUID, uuid4

import jwt
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.config import Settings, get_settings
from app.database.base import Base
from app.database.session import get_db_session
from app.main import create_app

TEST_JWT_SECRET = "datamind-test-jwt-secret-key-minimum-32-bytes"


def create_test_jwt(
    *,
    user_id: UUID | str | None = None,
    email: str = "analyst@example.com",
    secret: str = TEST_JWT_SECRET,
    expired: bool = False,
    audience: str = "authenticated",
    algorithm: str = "HS256",
) -> str:
    """Create a signed JWT for test authentication flows."""
    now = datetime.now(UTC)
    exp = now - timedelta(minutes=5) if expired else now + timedelta(minutes=30)
    payload = {
        "sub": str(user_id or uuid4()),
        "email": email,
        "role": "authenticated",
        "aud": audience,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
        "user_metadata": {"display_name": "Test Analyst"},
    }
    return jwt.encode(payload, secret, algorithm=algorithm)


@pytest.fixture(scope="session")
def test_settings(tmp_path_factory: pytest.TempPathFactory) -> Settings:
    """Provide isolated test settings backed by datamind_test PostgreSQL database."""
    base = get_settings()
    storage_dir: Path = tmp_path_factory.mktemp("datamind_test_storage")
    return Settings(
        ENVIRONMENT="test",
        DEBUG=False,
        DATABASE_URL=base.TEST_DATABASE_URL,
        TEST_DATABASE_URL=base.TEST_DATABASE_URL,
        SUPABASE_JWT_SECRET=TEST_JWT_SECRET,
        STORAGE_BACKEND="local",
        LOCAL_STORAGE_DIR=str(storage_dir),
        RATE_LIMIT_REQUESTS_PER_MINUTE=1000,
    )


@pytest.fixture(scope="session", autouse=True)
def prepare_test_schema(test_settings: Settings) -> None:
    """Ensure clean schema exists in datamind_test before running tests."""
    sync_url = test_settings.sync_database_url
    engine = create_engine(sync_url, poolclass=NullPool)
    try:
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
    finally:
        engine.dispose()


@pytest.fixture
async def db_session(test_settings: Settings) -> AsyncGenerator[AsyncSession]:
    """Provide an isolated async PostgreSQL session and truncate tables after each test."""
    engine = create_async_engine(test_settings.DATABASE_URL, poolclass=NullPool)
    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async with session_factory() as session:
        yield session

    async with engine.begin() as conn:
        await conn.execute(
            text(
                "TRUNCATE TABLE audit_logs, reports, ml_models, saved_charts, "
                "chat_messages, chat_sessions, analysis_jobs, dataset_versions, "
                "datasets, users RESTART IDENTITY CASCADE"
            )
        )
    await engine.dispose()


@pytest.fixture
async def client(
    test_settings: Settings,
    db_session: AsyncSession,
) -> AsyncGenerator[AsyncClient]:
    """Return an HTTPX AsyncClient wired to the FastAPI app with test dependencies."""
    app = create_app(test_settings)
    app.dependency_overrides[get_settings] = lambda: test_settings

    async def _override_db() -> AsyncGenerator[AsyncSession]:
        yield db_session

    app.dependency_overrides[get_db_session] = _override_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as async_client:
        yield async_client
