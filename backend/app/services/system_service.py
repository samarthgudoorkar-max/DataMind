"""System capability registry exposed by the Python backend."""

from app.api.v1.schemas import (
    ModuleCapability,
    PlatformLimits,
    SystemCapabilitiesResponse,
)
from app.config import Settings


def get_system_capabilities(settings: Settings) -> SystemCapabilitiesResponse:
    """Return authoritative module readiness and configuration bounds."""
    modules = [
        ModuleCapability(
            key="ingestion",
            code="Module A",
            name="Data Ingestion & Versioning",
            milestone=1,
            status="planned",
            route="/datasets",
            description=(
                "Validated CSV, XLSX, XLS, and JSON ingestion with content inspection, "
                "encoding detection, SHA-256 hashing, and immutable dataset versions."
            ),
            capabilities=[
                "Content-inspected file validation",
                "Encoding & delimiter detection",
                "Immutable dataset versioning",
            ],
        ),
        ModuleCapability(
            key="cleaning_analytics",
            code="Module B",
            name="Data Intelligence & Cleaning",
            milestone=2,
            status="planned",
            route="/explorer",
            description=(
                "Pandas/NumPy/SciPy statistical profiling, quality scoring, correlation "
                "matrices, outlier detection, and non-destructive cleaning pipelines."
            ),
            capabilities=[
                "Statistical profiling & quality score",
                "Missing value & outlier handling",
                "Versioned cleaning transformations",
            ],
        ),
        ModuleCapability(
            key="visualization",
            code="Module E",
            name="Visualization Studio",
            milestone=3,
            status="planned",
            route="/visualizations",
            description=(
                "Interactive Plotly chart specifications generated directly from "
                "verified Python aggregations across 9 chart types."
            ),
            capabilities=[
                "Bar, Line, Pie, Scatter, Box, Heatmap",
                "Aggregation & filter controls",
                "Save & export to analytical reports",
            ],
        ),
        ModuleCapability(
            key="ai_analyst",
            code="Module C",
            name="AI Data Analyst",
            milestone=4,
            status="planned",
            route="/analyst",
            description=(
                "OpenRouter natural-language interface backed by an allowlisted, "
                "Pydantic-validated Python calculation tool registry."
            ),
            capabilities=[
                "Allowlisted analytical tool execution",
                "Zero arbitrary code or SQL execution",
                "Streaming responses & persistent history",
            ],
        ),
        ModuleCapability(
            key="predictive_ml",
            code="Module D",
            name="Predictive Analytics",
            milestone=5,
            status="planned",
            route="/models",
            description=(
                "Scikit-learn and XGBoost regression, classification, and time-aware "
                "forecasting pipelines with strict data leakage prevention."
            ),
            capabilities=[
                "Linear, Random Forest & XGBoost models",
                "Chronological splits for forecasting",
                "Feature importance & metric comparison",
            ],
        ),
        ModuleCapability(
            key="reporting",
            code="Module F",
            name="Automated Reporting",
            milestone=6,
            status="planned",
            route="/reports",
            description=(
                "Publication-grade PDF (ReportLab) and Excel (OpenPyXL) analytical "
                "reports assembled from stored verified metrics and visualizations."
            ),
            capabilities=[
                "9-section ReportLab PDF reports",
                "Formula-safe OpenPyXL workbooks",
                "Private signed export URLs",
            ],
        ),
    ]

    return SystemCapabilitiesResponse(
        milestone="Milestone 0 — Platform Foundation",
        python_engine_active=True,
        modules=modules,
        limits=PlatformLimits(
            max_upload_size_mb=settings.MAX_UPLOAD_SIZE_MB,
            max_dataset_rows=settings.MAX_DATASET_ROWS,
            max_preview_rows=settings.MAX_PREVIEW_ROWS,
        ),
    )
