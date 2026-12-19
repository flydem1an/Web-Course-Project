from datetime import date, datetime
from typing import Annotated

from pydantic import AfterValidator, AwareDatetime, BaseModel, ConfigDict, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.time import KYIV, UTC, date_bounds, now_utc, unique_local_instant
from app.modules.booking.models import Appointment, AppointmentStatus
from app.modules.catalog.service import get_barber
from app.modules.schedule.models import WorkInterval

UtcTime = Annotated[datetime, AfterValidator(lambda value: value.astimezone(UTC))]


class Interval(BaseModel):
    model_config = ConfigDict(extra="forbid")
    starts_at: AwareDatetime
    ends_at: AwareDatetime


class ScheduleInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    intervals: list[Interval] = Field(max_length=24)


class ScheduleItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    work_date: date
    starts_at: UtcTime
    ends_at: UtcTime


def get_schedule(session: Session, barber_id: int, date_from: date, date_to: date) -> list[WorkInterval]:
    date_bounds(date_from, date_to)
    return list(session.scalars(select(WorkInterval).where(
        WorkInterval.barber_id == barber_id, WorkInterval.work_date.between(date_from, date_to),
    ).order_by(WorkInterval.starts_at)))


def replace_schedule(session: Session, barber_id: int, day: date, data: ScheduleInput) -> list[WorkInterval]:
    get_barber(session, barber_id, lock=True)
    now = now_utc()
    day_start, day_end = date_bounds(day, day)
    existing = get_schedule(session, barber_id, day, day)
    intervals = sorted((item.starts_at.astimezone(UTC), item.ends_at.astimezone(UTC)) for item in data.intervals)
    if day < now.astimezone(KYIV).date() or any(item.starts_at <= now for item in existing):
        raise ApiError(409, "SCHEDULE_CONFLICT", "Графік дня вже почався.")

    previous_end = day_start
    for start, end in intervals:
        if not day_start <= start < end <= day_end:
            raise ApiError(422, "INVALID_INTERVAL", "Інтервал має бути в межах обраної доби.")
        local_bounds = (instant.astimezone(KYIV) for instant in (start, end))
        if any(unique_local_instant(value.date(), value.time()) is None for value in local_bounds):
            raise ApiError(422, "INVALID_INTERVAL", "Оберіть однозначний час за Києвом.")
        if start < previous_end or start <= now:
            raise ApiError(409, "SCHEDULE_CONFLICT", "Інтервали перетинаються або вже почалися.")
        previous_end = end

    appointments = session.scalars(select(Appointment).where(
        Appointment.barber_id == barber_id, Appointment.starts_at >= day_start,
        Appointment.starts_at < day_end, Appointment.status != AppointmentStatus.CANCELLED,
    ))
    if any(not any(start <= item.starts_at and item.ends_at <= end for start, end in intervals) for item in appointments):
        raise ApiError(409, "SCHEDULE_CONFLICT", "Новий графік має вміщувати наявні записи.")

    session.execute(delete(WorkInterval).where(WorkInterval.barber_id == barber_id, WorkInterval.work_date == day))
    stored = [WorkInterval(barber_id=barber_id, work_date=day, starts_at=start, ends_at=end) for start, end in intervals]
    session.add_all(stored)
    session.commit()
    return stored
