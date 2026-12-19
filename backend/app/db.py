from collections.abc import AsyncGenerator
import os

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.config import get_settings

settings = get_settings()
_normalized = settings.normalized_database_url

_engine_kwargs: dict = {
    "pool_pre_ping": True,
    "connect_args": _normalized.connect_args,
}

# Neon + Vercel: never hold pooled connections across serverless invocations.
if settings.is_serverless or os.environ.get("NEON_SERVERLESS_POOL", "").lower() in {
    "1",
    "true",
    "yes",
}:
    _engine_kwargs["poolclass"] = NullPool

engine = create_async_engine(_normalized.async_url, **_engine_kwargs)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        yield session
