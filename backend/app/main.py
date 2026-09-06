"""Application factory and lifecycle for the Covenant inference service."""

from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from .api.routes import router
from .config import get_settings
from .core.errors import (
    CovenantError,
    covenant_error_handler,
    unhandled_error_handler,
    validation_error_handler,
)
from .services.registry import registry


def configure_logging(level: str) -> None:
    logging.basicConfig(
        level=getattr(logging, level, logging.INFO),
        format="%(asctime)s  %(levelname)-7s %(name)s  %(message)s",
        datefmt="%H:%M:%S",
    )


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title=settings.app_name,
        version=settings.api_version,
        description=(
            "Cost-sensitive credit decisioning. Serves calibrated default "
            "probabilities, policy bands and TreeSHAP reason codes from the "
            "model trained in the accompanying notebook."
        ),
        docs_url="/docs",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    app.add_exception_handler(CovenantError, covenant_error_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)
    app.add_exception_handler(Exception, unhandled_error_handler)

    app.include_router(router)

    @app.on_event("startup")
    def _startup() -> None:
        registry.load()
        logger = logging.getLogger("covenant")
        if registry.is_ready:
            logger.info("Covenant API ready — model and config loaded")
        else:
            logger.error("Covenant API started DEGRADED: %s", registry.load_error)

    @app.get("/", include_in_schema=False)
    def root() -> dict:
        return {
            "service": settings.app_name,
            "version": settings.api_version,
            "docs": "/docs",
            "health": "/api/health",
        }

    return app


app = create_app()
