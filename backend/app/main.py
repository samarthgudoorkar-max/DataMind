"""FastAPI application entrypoint and middleware configuration."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_v1_router
from app.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import RequestContextMiddleware, configure_logging
from app.core.rate_limit import RateLimitMiddleware
from app.database.session import dispose_db_engine, init_db_engine


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Initialize database pool and local storage on startup; release resources on exit."""
    settings: Settings = app.state.settings
    init_db_engine(settings)
    if settings.STORAGE_BACKEND == "local":
        settings.resolved_storage_dir.mkdir(parents=True, exist_ok=True)
    try:
        yield
    finally:
        await dispose_db_engine()


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    """Construct and configure the DataMind FastAPI application."""
    settings = custom_settings or get_settings()
    configure_logging(level=settings.LOG_LEVEL, environment=settings.ENVIRONMENT)

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="AI-powered Python-first data intelligence and analytics backend.",
        docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
        redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
        lifespan=lifespan,
    )
    app.state.settings = settings

    # Starlette wraps middlewares in reverse registration order:
    # CORSMiddleware (outermost) -> RequestContextMiddleware -> RateLimitMiddleware -> routes.
    app.add_middleware(
        RateLimitMiddleware,
        requests_per_minute=settings.RATE_LIMIT_REQUESTS_PER_MINUTE,
        exempt_paths={f"{settings.API_V1_PREFIX}/health/live"},
    )
    app.add_middleware(RequestContextMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
    )

    register_exception_handlers(app)
    app.include_router(api_v1_router, prefix=settings.API_V1_PREFIX)

    @app.get("/", tags=["Root"])
    async def root() -> dict[str, str]:
        return {
            "service": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "api_v1": settings.API_V1_PREFIX,
            "health": f"{settings.API_V1_PREFIX}/health",
        }

    return app


app = create_app()
