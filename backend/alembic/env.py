from alembic import context
from sqlalchemy import create_engine, pool

from app.core.database import Base
from app.core.settings import get_settings
from app.modules.booking import models as booking_models
from app.modules.catalog import models as catalog_models
from app.modules.identity import models as identity_models
from app.modules.reviews import models as review_models
from app.modules.schedule import models as schedule_models

url = get_settings().database_url

if context.is_offline_mode():
    context.configure(url=url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = create_engine(url, poolclass=pool.NullPool, hide_parameters=True)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
