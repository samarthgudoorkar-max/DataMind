"""Domain exceptions and uniform FastAPI error handlers."""

from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class DataMindError(Exception):
    """Base application exception mapped cleanly to HTTP error responses."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 400,
        error_code: str = "BAD_REQUEST",
        details: Any = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code
        self.details = details


class AuthenticationError(DataMindError):
    """Raised when credentials are missing, expired, or invalid."""

    def __init__(self, message: str = "Authentication required.", details: Any = None) -> None:
        super().__init__(
            message,
            status_code=401,
            error_code="AUTHENTICATION_ERROR",
            details=details,
        )


class AuthorizationError(DataMindError):
    """Raised when an authenticated user attempts to access another user's resource."""

    def __init__(
        self,
        message: str = "You do not have permission to access this resource.",
        details: Any = None,
    ) -> None:
        super().__init__(
            message,
            status_code=403,
            error_code="AUTHORIZATION_ERROR",
            details=details,
        )


class NotFoundError(DataMindError):
    """Raised when a requested entity does not exist."""

    def __init__(self, message: str = "Resource not found.", details: Any = None) -> None:
        super().__init__(
            message,
            status_code=404,
            error_code="NOT_FOUND",
            details=details,
        )


class ValidationError(DataMindError):
    """Raised when domain input fails validation rules."""

    def __init__(self, message: str = "Validation failed.", details: Any = None) -> None:
        super().__init__(
            message,
            status_code=422,
            error_code="VALIDATION_ERROR",
            details=details,
        )


class ConflictError(DataMindError):
    """Raised when a resource conflict occurs (e.g. duplicate email or file hash)."""

    def __init__(
        self,
        message: str = "Resource conflict.",
        *,
        error_code: str = "CONFLICT",
        details: Any = None,
    ) -> None:
        super().__init__(
            message,
            status_code=409,
            error_code=error_code,
            details=details,
        )


class RateLimitExceededError(DataMindError):
    """Raised when a caller exceeds the configured request budget."""

    def __init__(
        self,
        message: str = "Rate limit exceeded. Please retry shortly.",
        details: Any = None,
    ) -> None:
        super().__init__(
            message,
            status_code=429,
            error_code="RATE_LIMIT_EXCEEDED",
            details=details,
        )


class StorageError(DataMindError):
    """Raised on object storage read/write failures."""

    def __init__(self, message: str = "Storage operation failed.", details: Any = None) -> None:
        super().__init__(
            message,
            status_code=500,
            error_code="STORAGE_ERROR",
            details=details,
        )


class ExternalServiceError(DataMindError):
    """Raised when an upstream provider (e.g. OpenRouter, Supabase) fails."""

    def __init__(self, message: str = "Upstream service unavailable.", details: Any = None) -> None:
        super().__init__(
            message,
            status_code=502,
            error_code="EXTERNAL_SERVICE_ERROR",
            details=details,
        )


def _error_payload(
    request: Request,
    *,
    code: str,
    message: str,
    details: Any = None,
) -> dict[str, Any]:
    request_id = getattr(request.state, "request_id", None)
    return {
        "error": {
            "code": code,
            "message": message,
            "details": details,
            "request_id": request_id,
        }
    }


def register_exception_handlers(app: FastAPI) -> None:
    """Attach standardized JSON error handlers to the FastAPI instance."""

    @app.exception_handler(DataMindError)
    async def handle_datamind_error(request: Request, exc: DataMindError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(
                request,
                code=exc.error_code,
                message=exc.message,
                details=exc.details,
            ),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content=_error_payload(
                request,
                code="REQUEST_VALIDATION_ERROR",
                message="Request payload validation failed.",
                details=exc.errors(),
            ),
        )

    @app.exception_handler(HTTPException)
    async def handle_http_exception(request: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(
                request,
                code=f"HTTP_{exc.status_code}",
                message=str(exc.detail),
            ),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content=_error_payload(
                request,
                code="INTERNAL_SERVER_ERROR",
                message="An unexpected internal error occurred.",
            ),
        )
