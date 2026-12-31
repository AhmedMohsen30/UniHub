from alembic import context

from api.db import Base, connect

with connect().begin() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata)
    context.run_migrations()
