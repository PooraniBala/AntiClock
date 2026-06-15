from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # DB
    database_url: str = "postgresql://postgres:sa@localhost:5432/crm_dev"
    test_database_url: str = "postgresql://postgres:sa@localhost:5432/crm_test"

    # Auth
    secret_key: str = "changeme-super-secret-key-at-least-32-chars"
    access_token_expire_minutes: int = 480

    # CORS
    web_origin: str = "http://localhost:5173"

    # App
    environment: str = "development"
    log_level: str = "info"
    app_title: str = "IT CRM API"
    app_version: str = "1.0.0"


@lru_cache
def get_settings() -> Settings:
    return Settings()
