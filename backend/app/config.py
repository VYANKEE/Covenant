"""Runtime configuration for the Covenant inference service."""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]


class Settings:
    """Environment-driven settings. Kept dependency-free on purpose."""

    def __init__(self) -> None:
        self.app_name: str = os.getenv("APP_NAME", "Covenant Inference API")
        self.api_version: str = os.getenv("API_VERSION", "1.0.0")

        model_dir = os.getenv("MODEL_DIR", str(BASE_DIR / "model"))
        self.model_dir: Path = Path(model_dir).expanduser().resolve()

        self.model_path: Path = self.model_dir / os.getenv(
            "MODEL_FILE", "credit_risk_model.pkl"
        )
        self.config_path: Path = self.model_dir / os.getenv(
            "CONFIG_FILE", "model_config.json"
        )
        self.metrics_path: Path = self.model_dir / os.getenv(
            "METRICS_FILE", "model_metrics.json"
        )

        origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
        )
        self.cors_origins: list[str] = [o.strip() for o in origins.split(",") if o.strip()]

        self.log_level: str = os.getenv("LOG_LEVEL", "INFO").upper()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
