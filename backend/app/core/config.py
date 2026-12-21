from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BACKEND_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DEFAULT_SQLITE_URL = f"sqlite:///{(DATA_DIR / 'riverwatch.db').as_posix()}"


class Settings(BaseSettings):
    """Runtime configuration. Every field can be overridden with a RIVERWATCH_* env var."""

    database_url: str = DEFAULT_SQLITE_URL

    # Demo-friendly defaults (override for production, e.g. RIVERWATCH_OFFLINE_AFTER_SECONDS=900)
    offline_after_seconds: int = 15
    persistence_bad_readings: int = 3
    persistence_good_readings: int = 5

    # Built-in simulator
    sim_autostart: bool = True
    sim_interval_seconds: float = 2.0

    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:5174,http://127.0.0.1:5174"
    )

    model_config = SettingsConfigDict(
        env_prefix="RIVERWATCH_",
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
