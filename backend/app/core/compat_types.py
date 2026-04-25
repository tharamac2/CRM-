"""
Cross-DB type aliases — SQLite-safe for local dev, MySQL-optimised in production.
Import these instead of raw SQLAlchemy types in models.
"""
from sqlalchemy import SmallInteger, Integer, DateTime as _DateTime, String
from app.core.config import settings

_SQLITE = settings.DATABASE_URL.startswith("sqlite")

# Use plain Integer for SQLite (no unsigned / precision support needed)
TinyInt = SmallInteger if _SQLITE else Integer
DateTimeP = _DateTime  # SQLite ignores precision arg, MySQL uses it
