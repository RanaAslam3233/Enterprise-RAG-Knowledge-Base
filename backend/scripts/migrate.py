#!/usr/bin/env python3
"""Run Alembic migrations against DATABASE_URL (Neon or local)."""

from __future__ import annotations

import sys
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text

# Ensure `app` is importable when invoked as a script.
BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from app.config import get_settings  # noqa: E402


def main() -> None:
    settings = get_settings()
    sync_url = settings.sync_database_url
    print(f"Migrating database…")

    engine = create_engine(sync_url)
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
    engine.dispose()

    cfg = Config(str(BACKEND_ROOT / "alembic.ini"))
    cfg.set_main_option("sqlalchemy.url", sync_url)
    command.upgrade(cfg, "head")
    print("Migrations complete.")


if __name__ == "__main__":
    main()
