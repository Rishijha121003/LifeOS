import os
import sys
from logging.config import fileConfig

from sqlalchemy import engine_from_config
from sqlalchemy import pool

from alembic import context
from dotenv import load_dotenv

# Add project root to sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

load_dotenv()

# Alembic Config object
config = context.config

# Setup logging
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Resolve database URL: explicit -x db_url or explicit config option takes precedence,
# otherwise share the exact resolved URL from app.db.session.
_PLACEHOLDER_URL = "driver://user:pass@localhost/dbname"
_x_args = context.get_x_argument(as_dictionary=True)
_configured_url = config.get_main_option("sqlalchemy.url")

if _x_args.get("db_url"):
    database_url = _x_args["db_url"]
elif _configured_url and _configured_url != _PLACEHOLDER_URL:
    database_url = _configured_url
else:
    from app.db.session import DATABASE_URL as RESOLVED_DATABASE_URL

    database_url = RESOLVED_DATABASE_URL

config.set_main_option("sqlalchemy.url", database_url)

from app.db.base import Base
import app.models  # Ensure all models are registered

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        render_as_batch=bool(url and url.startswith("sqlite")),
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode."""
    url = config.get_main_option("sqlalchemy.url")
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            render_as_batch=bool(url and url.startswith("sqlite")),
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
