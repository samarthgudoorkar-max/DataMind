"""Unit tests for configuration properties and safety bounds."""

from app.config import Settings


def test_sync_database_url_conversion() -> None:
    settings = Settings(DATABASE_URL="postgresql+asyncpg://user:pass@localhost:5432/datamind")
    assert settings.sync_database_url == "postgresql+psycopg://user:pass@localhost:5432/datamind"
    assert settings.async_database_url == "postgresql+asyncpg://user:pass@localhost:5432/datamind"


def test_managed_postgres_url_normalization_and_cors_csv() -> None:
    settings = Settings(
        DATABASE_URL="postgres://user:pass@db.render.com:5432/datamind",
        CORS_ORIGINS="https://samarthgudoorkar-max.github.io, http://localhost:5173",
    )
    assert settings.async_database_url == "postgresql+asyncpg://user:pass@db.render.com:5432/datamind"
    assert settings.sync_database_url == "postgresql+psycopg://user:pass@db.render.com:5432/datamind"
    assert settings.CORS_ORIGINS == [
        "https://samarthgudoorkar-max.github.io",
        "http://localhost:5173",
    ]


def test_default_limits_and_model() -> None:
    settings = Settings()
    assert settings.MAX_UPLOAD_SIZE_MB == 25
    assert settings.max_upload_size_bytes == 25 * 1024 * 1024
    assert settings.MAX_DATASET_ROWS == 100_000
    assert settings.OPENROUTER_MODEL == "openrouter/free"


def test_integration_flags_default_false_when_empty() -> None:
    settings = Settings(
        SUPABASE_URL="",
        SUPABASE_ANON_KEY="",
        SUPABASE_SERVICE_ROLE_KEY="",
        SUPABASE_JWT_SECRET="",
        SUPABASE_JWKS_URL="",
        OPENROUTER_API_KEY="",
    )
    assert settings.is_supabase_auth_configured is False
    assert settings.is_supabase_storage_configured is False
    assert settings.is_openrouter_configured is False
