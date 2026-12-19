from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.core.errors import register_error_handlers
from app.core.settings import get_settings
from app.modules.booking.routes import router as booking_router
from app.modules.booking.staff_routes import router as staff_booking_router
from app.modules.catalog.routes import router as catalog_router
from app.modules.identity.routes import router as identity_router
from app.modules.identity.admin_routes import router as clients_router
from app.modules.reviews.routes import router as reviews_router
from app.modules.reporting.routes import router as reporting_router
from app.modules.schedule.routes import router as schedule_router


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    get_settings()
    yield


app = FastAPI(
    title="API барбершопу",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
    lifespan=lifespan,
)
register_error_handlers(app)
app.include_router(identity_router, prefix="/api/v1")
app.include_router(catalog_router, prefix="/api/v1")
app.include_router(schedule_router, prefix="/api/v1")
app.include_router(booking_router, prefix="/api/v1")
app.include_router(staff_booking_router, prefix="/api/v1")
app.include_router(clients_router, prefix="/api/v1")
app.include_router(reviews_router, prefix="/api/v1")
app.include_router(reporting_router, prefix="/api/v1")
