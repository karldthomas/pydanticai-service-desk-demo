"""Alembic bridge: connect migration scripts to the application's SQLModel schema."""

from alembic import context
from app.db import get_engine
from app.models import SQLModel
config = context.config

def run_migrations_online():
    """Apply ordered schema revisions using a live database connection."""
    with get_engine().connect() as connection:
        context.configure(connection=connection, target_metadata=SQLModel.metadata,
            compare_type=True, render_as_batch=False)
        with context.begin_transaction():
            context.run_migrations()

if context.is_offline_mode():
    raise RuntimeError('Offline migrations are disabled; database access must run in AWS')
else:
    run_migrations_online()
