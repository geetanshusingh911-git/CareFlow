from functools import lru_cache
from zoneinfo import ZoneInfo

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment or .env."""

    app_name: str = "Hospital Management System"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./hospital.db"
    hospital_timezone: str = "Asia/Kolkata"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.hospital_timezone)


@lru_cache
def get_settings() -> Settings:
    return Settings()
