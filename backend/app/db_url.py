"""Normalize Postgres URLs for asyncpg (Neon) and Alembic (psycopg)."""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse


# Query params that asyncpg rejects when passed through the SQLAlchemy URL.
_ASYNCPG_UNSUPPORTED_QUERY_KEYS = frozenset(
    {
        "sslmode",
        "ssl",
        "channel_binding",
        "gssencmode",
        "options",
    }
)


@dataclass(frozen=True)
class NormalizedDatabaseUrl:
    """Async SQLAlchemy URL plus connect_args for Neon/serverless SSL."""

    async_url: str
    sync_url: str
    connect_args: dict


def _ensure_postgresql_scheme(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql://" + url[len("postgres://") :]
    return url


def _swap_driver(url: str, driver: str) -> str:
    """Force `postgresql+{driver}://...`, preserving host/path/query."""
    url = _ensure_postgresql_scheme(url)
    parsed = urlparse(url)
    # scheme may be "postgresql" or "postgresql+asyncpg" etc.
    return urlunparse(parsed._replace(scheme=f"postgresql+{driver}"))


def normalize_database_url(url: str) -> NormalizedDatabaseUrl:
    """Prepare a Neon/local DATABASE_URL for SQLAlchemy asyncpg + Alembic.

    - Accepts `postgres://` or `postgresql://` (with or without a driver).
    - Strips `sslmode` / `channel_binding` from the async URL (asyncpg rejects them).
    - Enables SSL via `connect_args` when Neon or sslmode=require is detected.
    - Builds a sync `postgresql+psycopg://` URL that keeps SSL query params.
    """
    raw = _ensure_postgresql_scheme(url.strip())
    parsed = urlparse(raw)
    query_pairs = parse_qsl(parsed.query, keep_blank_values=True)
    query = {k.lower(): v for k, v in query_pairs}

    host = (parsed.hostname or "").lower()
    sslmode = (query.get("sslmode") or "").lower()
    needs_ssl = (
        "neon.tech" in host
        or sslmode in {"require", "verify-ca", "verify-full"}
        or query.get("ssl", "").lower() in {"true", "1", "require"}
    )

    async_pairs = [(k, v) for k, v in query_pairs if k.lower() not in _ASYNCPG_UNSUPPORTED_QUERY_KEYS]
    async_query = urlencode(async_pairs)
    async_url = urlunparse(
        urlparse(_swap_driver(raw, "asyncpg"))._replace(query=async_query)
    )

    # psycopg understands sslmode in the URL; keep original SSL-related params.
    sync_url = _swap_driver(raw, "psycopg")

    connect_args: dict = {}
    if needs_ssl:
        # asyncpg expects an SSL context / truthy flag, not libpq's sslmode kwarg.
        connect_args["ssl"] = True

    return NormalizedDatabaseUrl(
        async_url=async_url,
        sync_url=sync_url,
        connect_args=connect_args,
    )
