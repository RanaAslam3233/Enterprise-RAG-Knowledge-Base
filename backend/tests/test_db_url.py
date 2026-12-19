from app.db_url import normalize_database_url


def test_postgres_scheme_and_sslmode_stripped_for_asyncpg():
    raw = "postgres://user:pass@ep-abc.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
    normalized = normalize_database_url(raw)

    assert normalized.async_url.startswith("postgresql+asyncpg://")
    assert "sslmode" not in normalized.async_url
    assert "channel_binding" not in normalized.async_url
    assert normalized.connect_args.get("ssl") is True
    assert normalized.sync_url.startswith("postgresql+psycopg://")
    assert "sslmode=require" in normalized.sync_url


def test_local_url_keeps_asyncpg_without_ssl():
    raw = "postgresql+asyncpg://rag:rag@localhost:5432/rag"
    normalized = normalize_database_url(raw)

    assert normalized.async_url == "postgresql+asyncpg://rag:rag@localhost:5432/rag"
    assert normalized.connect_args == {}
    assert normalized.sync_url == "postgresql+psycopg://rag:rag@localhost:5432/rag"


def test_neon_host_enables_ssl_even_without_query():
    raw = "postgresql://user:pass@ep-abc.neon.tech/neondb"
    normalized = normalize_database_url(raw)
    assert normalized.connect_args.get("ssl") is True
