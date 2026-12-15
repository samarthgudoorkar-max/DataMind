"""Typed Pydantic v2 response and request schemas for API v1."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class DatabaseHealthStatus(BaseModel):
    """PostgreSQL connectivity probe status."""

    status: Literal["up", "down"]
    dialect: str = "postgresql"
    latency_ms: float | None = None
    error: str | None = None


class StorageHealthStatus(BaseModel):
    """Object storage readiness status."""

    backend: Literal["local", "supabase"]
    configured: bool
    bucket: str


class AIProviderHealthStatus(BaseModel):
    """LLM provider readiness without exposing secret credentials."""

    provider: str = "openrouter"
    model: str
    configured: bool


class AuthHealthStatus(BaseModel):
    """Authentication configuration status."""

    provider: str = "supabase"
    configured: bool


class PlatformLimits(BaseModel):
    """Configured ingestion and analytical safety bounds."""

    max_upload_size_mb: int
    max_dataset_rows: int
    max_preview_rows: int


class HealthChecks(BaseModel):
    """Subsystem health probe breakdown."""

    database: DatabaseHealthStatus
    storage: StorageHealthStatus
    ai: AIProviderHealthStatus
    auth: AuthHealthStatus


class HealthResponse(BaseModel):
    """Complete system health payload returned by GET /api/v1/health."""

    status: Literal["healthy", "degraded"]
    service: str
    version: str
    environment: str
    timestamp: datetime
    checks: HealthChecks
    limits: PlatformLimits


class LivenessResponse(BaseModel):
    """Minimal liveness probe payload."""

    status: Literal["alive"]


class ReadinessResponse(BaseModel):
    """Readiness probe payload verifying database availability."""

    status: Literal["ready", "not_ready"]
    database_latency_ms: float | None = None


class ModuleCapability(BaseModel):
    """Metadata describing one of DataMind's six core analytical modules."""

    key: str
    code: str
    name: str
    milestone: int
    status: Literal["active", "planned"]
    route: str
    description: str
    capabilities: list[str]


class SystemCapabilitiesResponse(BaseModel):
    """Platform capability matrix driven by backend configuration."""

    milestone: str
    python_engine_active: bool
    modules: list[ModuleCapability]
    limits: PlatformLimits


# ---- Authentication Schemas ----


def _validate_email_address(value: str) -> str:
    cleaned = value.strip().lower()
    if "@" not in cleaned or "." not in cleaned.split("@")[-1] or len(cleaned) > 320:
        raise ValueError("Please enter a valid email address.")
    local, domain = cleaned.split("@", 1)
    if not local or not domain or " " in cleaned:
        raise ValueError("Please enter a valid email address.")
    return cleaned


class SignupRequest(BaseModel):
    """User registration request payload."""

    email: str = Field(min_length=5, max_length=320)
    password: str = Field(min_length=8, max_length=128)
    display_name: str | None = Field(default=None, max_length=120)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return _validate_email_address(v)

    @field_validator("display_name")
    @classmethod
    def clean_display_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        stripped = v.strip()
        return stripped or None


class LoginRequest(BaseModel):
    """User sign-in request payload."""

    email: str = Field(min_length=5, max_length=320)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return _validate_email_address(v)


class AuthUserResponse(BaseModel):
    """Authenticated user profile exposed safely to the client."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    display_name: str | None
    created_at: datetime


class AuthTokenResponse(BaseModel):
    """Signed JWT session payload returned on signup or login."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"  # noqa: S105
    expires_in: int
    user: AuthUserResponse


# ---- Dataset & Ingestion Schemas ----


class ColumnNumericStats(BaseModel):
    """Summary statistics computed in Python for numeric columns."""

    mean: float | None = None
    median: float | None = None
    std: float | None = None
    min: float | None = None
    max: float | None = None


class ColumnProfileSchema(BaseModel):
    """Per-column schema and statistical profile."""

    name: str
    inferred_type: str
    pandas_dtype: str
    null_count: int
    null_pct: float
    unique_count: int
    sample_values: list[Any]
    stats: ColumnNumericStats | None = None


class DatasetProfileSchema(BaseModel):
    """Dataset-level structural and quality metrics."""

    row_count: int
    column_count: int
    duplicate_row_count: int
    missing_cell_count: int
    missing_cell_pct: float
    quality_score: float
    encoding: str | None = None
    delimiter: str | None = None
    columns: list[ColumnProfileSchema]


class DatasetVersionSummary(BaseModel):
    """Immutable dataset version metadata."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    version_number: int
    file_hash: str
    file_size_bytes: int
    created_at: datetime


class DatasetSummary(BaseModel):
    """Dataset list and overview item."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    description: str | None = None
    format: str
    row_count: int
    column_count: int
    file_size_bytes: int = 0
    quality_score: float | None = None
    active_version_id: UUID | None = None
    last_analyzed_at: datetime | None = None
    created_at: datetime


class DatasetDetailResponse(BaseModel):
    """Full dataset record with versions and stored statistical profile."""

    dataset: DatasetSummary
    versions: list[DatasetVersionSummary]
    profile: DatasetProfileSchema | None = None


class DatasetPreviewResponse(BaseModel):
    """Bounded real row preview parsed from persisted dataset artifact."""

    dataset_id: UUID
    name: str
    format: str
    total_rows: int
    offset: int
    limit: int
    columns: list[str]
    rows: list[dict[str, Any]]
    profile: DatasetProfileSchema | None = None


# ---- Sample Datasets (Read-Only) Schemas ----


class SampleDatasetInfo(BaseModel):
    """Metadata descriptor for a static read-only sample dataset asset."""

    id: str
    filename: str
    format: str
    title: str
    description: str
    file_size_bytes: int
    is_sample: Literal[True] = True


class SampleDatasetPreviewResponse(BaseModel):
    """Python-parsed preview and profile for a static sample dataset."""

    sample_id: str
    filename: str
    format: str
    title: str
    description: str
    file_size_bytes: int
    is_sample: Literal[True] = True
    total_rows: int
    column_count: int
    offset: int
    limit: int
    columns: list[str]
    rows: list[dict[str, Any]]
    profile: DatasetProfileSchema


# ---- Dashboard Overview Schemas ----


class RecentJobSummary(BaseModel):
    """Concise analysis job row for dashboard overview."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    dataset_id: UUID | None
    job_type: str
    status: str
    progress: float
    created_at: datetime


class RecentActivityItem(BaseModel):
    """Real user activity event derived from analysis jobs and audit trails."""

    id: str
    action: str
    description: str
    resource_type: str
    resource_id: str | None = None
    status: str = "completed"
    created_at: datetime


class RecentChatSummary(BaseModel):
    """Concise AI chat session row for dashboard overview."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    dataset_id: UUID
    title: str
    created_at: datetime


class RecentReportSummary(BaseModel):
    """Concise report row for dashboard overview."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    dataset_id: UUID
    report_type: str
    status: str
    created_at: datetime


class DashboardOverviewResponse(BaseModel):
    """Real database-backed overview metrics for the authenticated user."""

    user_display_name: str | None = None
    user_email: str
    dataset_count: int = Field(ge=0)
    total_rows_analyzed: int = Field(ge=0)
    completed_jobs_count: int = Field(ge=0)
    active_jobs_count: int = Field(ge=0)
    conversation_count: int = Field(ge=0)
    report_count: int = Field(ge=0)
    recent_datasets: list[DatasetSummary]
    recent_jobs: list[RecentJobSummary]
    recent_activity: list[RecentActivityItem]
    recent_conversations: list[RecentChatSummary]
    recent_reports: list[RecentReportSummary]
