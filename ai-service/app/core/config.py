import os
import shutil
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    host: str = "127.0.0.1"
    port: int = 8000
    tesseract_cmd: str = ""
    llm_api_key: str = ""
    llm_base_url: str = "https://api.openai.com/v1"
    llm_model: str = "gpt-4o-mini"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "gemma3:1b"
    ollama_timeout_seconds: float = 25.0

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()


def resolve_tesseract_path() -> str | None:
    settings = get_settings()
    if settings.tesseract_cmd and os.path.isfile(settings.tesseract_cmd):
        return settings.tesseract_cmd

    on_path = shutil.which("tesseract")
    if on_path:
        return on_path

    local_app_data = os.environ.get("LOCALAPPDATA", "")
    common_windows_paths = [
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    ]
    if local_app_data:
        common_windows_paths.insert(
            0, os.path.join(local_app_data, "Programs", "Tesseract-OCR", "tesseract.exe")
        )
    for candidate in common_windows_paths:
        if os.path.isfile(candidate):
            return candidate
    return None
