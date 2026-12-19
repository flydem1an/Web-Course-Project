from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import select

from app.core.errors import ApiError
from app.modules.catalog.models import BarberProfile
from app.modules.catalog.service import get_barber
from app.modules.identity.routes import BarberUser, SessionDependency, require_admin
from app.modules.schedule.service import ScheduleInput, ScheduleItem, get_schedule, replace_schedule

router = APIRouter(tags=["Графік"])
admin = APIRouter(prefix="/admin/barbers", dependencies=[Depends(require_admin)])


@admin.get("/{barber_id}/schedule", response_model=list[ScheduleItem])
def schedule(barber_id: int, date_from: date, date_to: date, session: SessionDependency):
    get_barber(session, barber_id)
    return get_schedule(session, barber_id, date_from, date_to)


@admin.put("/{barber_id}/schedule/{day}", response_model=list[ScheduleItem])
def update_schedule(barber_id: int, day: date, data: ScheduleInput, session: SessionDependency):
    return replace_schedule(session, barber_id, day, data)


def own_barber_id(session: SessionDependency, user: BarberUser) -> int:
    barber_id = session.scalar(select(BarberProfile.id).where(BarberProfile.user_id == user.id))
    if barber_id is None:
        raise ApiError(404, "BARBER_NOT_FOUND", "Профіль майстра не знайдено.")
    return barber_id


@router.get("/barber/schedule", response_model=list[ScheduleItem])
def own_schedule(date_from: date, date_to: date, session: SessionDependency, user: BarberUser):
    return get_schedule(session, own_barber_id(session, user), date_from, date_to)


router.include_router(admin)
