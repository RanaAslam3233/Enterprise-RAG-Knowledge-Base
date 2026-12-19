from functools import lru_cache
import os
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

from app.db_url import NormalizedDatabaseUrl, normalize_database_url


def _default_upload_dir() -> str:
    # Vercel (and most serverless hosts) only allow writes under /tmp.
    if os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"):
        return "/tmp/rag-uploads"
    return "data/uploads"


def _running_serverless() -> bool:
    return bool(os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"))


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database (Neon postgres:// / postgresql:// URLs are normalized in db.py)
    database_url: str = "postgresql+asyncpg://rag:rag@localhost:5432/rag"

    # Gemini
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_embedding_model: str = "gemini-embedding-001"
    # Match existing pgvector column (gemini-embedding-001 supports 768/1536/3072).
    embedding_dimensions: int = 1536

    # Ingestion
    upload_dir: str = _default_upload_dir()
    chunk_size: int = 1000
    chunk_overlap: int = 150
    embedding_batch_size: int = 64
    max_upload_mb: int = 50

    # Retrieval
    top_k: int = 6
    # Cosine similarity below this on every retrieved chunk => "not found" answer
    score_threshold: float = 0.15

    # API / hosting
    cors_origins: str = "http://localhost:5173,http://localhost:3000"
    # Force serverless behavior locally with SERVERLESS=true; auto-detected on Vercel.
    serverless: bool = False

    @property
    def is_serverless(self) -> bool:
        return self.serverless or _running_serverless()

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        # On Vercel, allow the deployment host when CORS_ORIGINS wasn't customized.
        vercel_url = os.environ.get("VERCEL_URL")
        if vercel_url:
            origin = vercel_url if vercel_url.startswith("http") else f"https://{vercel_url}"
            if origin not in origins:
                origins.append(origin)
        return origins

    @property
    def normalized_database_url(self) -> NormalizedDatabaseUrl:
        return normalize_database_url(self.database_url)

    @property
    def sync_database_url(self) -> str:
        return self.normalized_database_url.sync_url

    @property
    def resolved_upload_dir(self) -> Path:
        path = Path(self.upload_dir)
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache
def get_settings() -> Settings:
    return Settings()
