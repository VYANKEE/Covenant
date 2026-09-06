"""Domain errors and the JSON error envelope used by every endpoint."""

from __future__ import annotations

from typing import Any

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


# Numeric literals rather than starlette's constants: the constant names have
# been renamed across versions, and the numbers never change.
HTTP_422 = 422
HTTP_500 = 500
HTTP_503 = 503


class CovenantError(Exception):
    """Base class for expected, user-facing failures."""

    status_code = HTTP_500
    code = "internal_error"

    def __init__(self, message: str, *, details: Any = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details


class ModelUnavailableError(CovenantError):
    status_code = HTTP_503
    code = "model_unavailable"


class MetricsUnavailableError(CovenantError):
    status_code = 404
    code = "metrics_unavailable"


class ScoringError(CovenantError):
    status_code = HTTP_422
    code = "scoring_failed"


def error_body(code: str, message: str, details: Any = None) -> dict[str, Any]:
    body: dict[str, Any] = {"error": {"code": code, "message": message}}
    if details is not None:
        body["error"]["details"] = details
    return body


async def covenant_error_handler(_: Request, exc: CovenantError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content=error_body(exc.code, exc.message, exc.details),
    )


async def validation_error_handler(
    _: Request, exc: RequestValidationError
) -> JSONResponse:
    """Turn pydantic's nested output into flat, human-readable field errors."""
    fields = []
    for err in exc.errors():
        location = [str(part) for part in err.get("loc", []) if part != "body"]
        fields.append(
            {
                "field": ".".join(location) or "body",
                "message": err.get("msg", "Invalid value"),
            }
        )
    return JSONResponse(
        status_code=HTTP_422,
        content=error_body(
            "invalid_input",
            "One or more fields are outside the accepted range.",
            fields,
        ),
    )


async def unhandled_error_handler(_: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=HTTP_500,
        content=error_body(
            "internal_error",
            "The service hit an unexpected error while handling this request.",
        ),
    )
