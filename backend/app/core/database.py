"""Async SQLAlchemy engine/session. Postgres in production, SQLite for local tests."""
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings


class Base(DeclarativeBase):
    pass


def _engine_kwargs(url: str) -> dict:
    if url.startswith("sqlite"):
        return {"connect_args": {"check_same_thread": False}}
    kwargs: dict = {"pool_pre_ping": True}
    if "neon.tech" in url:
        # Neon requires TLS; asyncpg takes a real ssl flag, not sslmode.
        # Pin search_path too: Neon's pooler (PgBouncer) can hand out a
        # server connection whose search_path was emptied by another
        # session (pg_dump's restore does exactly this via set_config),
        # which breaks every unqualified table name. server_settings is
        # applied at connect time, so each new connection states it.
        kwargs["connect_args"] = {
            "ssl": True,
            "server_settings": {"search_path": "public"},
        }
    return kwargs


engine = create_async_engine(settings.database_url, **_engine_kwargs(settings.database_url))
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
