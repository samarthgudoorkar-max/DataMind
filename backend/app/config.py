"""Application configuration via environment variables."""

import json
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, computed_field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Typed runtime configuration loaded from environment variables and .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    APP_NAME: str = "DataMind API"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: Literal["development", "staging", "production", "test"] = "development"
    DEBUG: bool = False
    LOG_LEVEL: str = "INFO"
    API_V1_PREFIX: str = "/api/v1"

    CORS_ORIGINS: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _parse_cors_origins(cls, value: object) -> list[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return []
            if stripped.startswith("["):
                parsed = json.loads(stripped)
                if isinstance(parsed, list):
                    return [str(item).strip() for item in parsed if str(item).strip()]
            return [item.strip() for item in stripped.split(",") if item.strip()]
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        return ["http://localhost:5173", "http://127.0.0.1:5173"]

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://datamind:datamind@localhost:5432/datamind"
    TEST_DATABASE_URL: str = "postgresql+asyncpg://datamind:datamind@localhost:5432/datamind_test"
    DB_POOL_SIZE: int = Field(default=5, ge=1, le=50)
    DB_MAX_OVERFLOW: int = Field(default=10, ge=0, le=100)
    DB_ECHO: bool = False

    # Supabase Auth & Storage
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""
    SUPABASE_JWKS_URL: str = ""
    SUPABASE_STORAGE_BUCKET: str = "datamind-datasets"

    # Storage
    STORAGE_BACKEND: Literal["local", "supabase"] = "local"
    LOCAL_STORAGE_DIR: str = "./storage"
    SAMPLE_DATASETS_DIR: str = ""

    # OpenRouter
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_MODEL: str = "openrouter/free"
    OPENROUTER_TIMEOUT_SECONDS: int = Field(default=45, ge=5, le=300)

    # Security & Limits
    JWT_ALGORITHM: str = "HS256"
    JWT_AUDIENCE: str = "authenticated"
    LOCAL_JWT_SECRET: str = ""
    LOCAL_JWT_EXPIRE_MINUTES: int = Field(default=1440, ge=15, le=43200)
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = Field(default=120, ge=1, le=10000)
    MAX_UPLOAD_SIZE_MB: int = Field(default=25, ge=1, le=250)
    MAX_UNCOMPRESSED_SPREADSHEET_MB: int = Field(default=100, ge=10, le=500)
    MAX_DATASET_ROWS: int = Field(default=100_000, ge=100, le=5_000_000)
    MAX_PREVIEW_ROWS: int = Field(default=100, ge=10, le=1000)

    @computed_field
    @property
    def async_database_url(self) -> str:
        """Return an asyncpg PostgreSQL driver URL for SQLAlchemy runtime."""
        url = self.DATABASE_URL
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+asyncpg://", 1)
        if url.startswith("postgresql://"):
            return url.replace("postgresql://", "postgresql+asyncpg://", 1)
        return url

    @computed_field
    @property
    def sync_database_url(self) -> str:
        """Return a synchronous PostgreSQL driver URL for Alembic and sync utilities."""
        url = self.DATABASE_URL
        if url.startswith("postgresql+asyncpg://"):
            return url.replace("postgresql+asyncpg://", "postgresql+psycopg://", 1)
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+psycopg://", 1)
        if url.startswith("postgresql://"):
            return url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url

    @computed_field
    @property
    def max_upload_size_bytes(self) -> int:
        """Maximum allowed upload payload size in bytes."""
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    @computed_field
    @property
    def max_uncompressed_spreadsheet_bytes(self) -> int:
        """Maximum expanded XML payload size permitted inside XLSX archives."""
        return self.MAX_UNCOMPRESSED_SPREADSHEET_MB * 1024 * 1024

    @computed_field
    @property
    def effective_hs256_secret(self) -> str:
        """Return configured HS256 secret (Supabase secret preferred, local secret fallback)."""
        return self.SUPABASE_JWT_SECRET or self.LOCAL_JWT_SECRET

    @computed_field
    @property
    def is_supabase_auth_configured(self) -> bool:
        """Whether Supabase JWT verification credentials are configured."""
        return bool(self.SUPABASE_JWT_SECRET or self.SUPABASE_JWKS_URL or self.SUPABASE_URL)

    @computed_field
    @property
    def is_supabase_storage_configured(self) -> bool:
        """Whether Supabase private object storage credentials are configured."""
        return bool(self.SUPABASE_URL and self.SUPABASE_SERVICE_ROLE_KEY)

    @computed_field
    @property
    def is_openrouter_configured(self) -> bool:
        """Whether OpenRouter LLM access is configured."""
        return bool(self.OPENROUTER_API_KEY)

    @computed_field
    @property
    def resolved_jwks_url(self) -> str:
        """Return explicit JWKS URL or derive it from SUPABASE_URL."""
        if self.SUPABASE_JWKS_URL:
            return self.SUPABASE_JWKS_URL
        if self.SUPABASE_URL:
            return f"{self.SUPABASE_URL.rstrip('/')}/auth/v1/.well-known/jwks.json"
        return ""

    @computed_field
    @property
    def resolved_storage_dir(self) -> Path:
        """Resolve local storage path without allowing relative traversal escapes."""
        return Path(self.LOCAL_STORAGE_DIR).resolve()

    @computed_field
    @property
    def resolved_sample_datasets_dir(self) -> Path:
        """Resolve directory containing static read-only sample datasets."""
        if self.SAMPLE_DATASETS_DIR:
            return Path(self.SAMPLE_DATASETS_DIR).resolve()
        repo_root_samples = (Path(__file__).resolve().parents[2] / "sample_datasets").resolve()
        if repo_root_samples.exists():
            return repo_root_samples
        return (Path(__file__).resolve().parents[1] / "sample_datasets").resolve()


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings singleton."""
    return Settings()
