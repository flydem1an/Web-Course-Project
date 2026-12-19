from datetime import date as LocalDate, datetime

from pydantic import BaseModel
from sqlalchemy import Date, case, cast, func, or_, select, text
from sqlalchemy.orm import Session

from app.core.database import session_factory
from app.core.time import KYIV, date_bounds, now_utc
from app.modules.booking.models import Appointment, AppointmentStatus
from app.modules.catalog.models import BarberProfile, Service
from app.modules.identity.models import User
from app.modules.schedule.models import WorkInterval
from app.modules.schedule.service import UtcTime


class DailyLine(BaseModel):
    date: LocalDate
    counts_by_status: dict[AppointmentStatus, int]
    revenue_minor: int


class ServiceLine(BaseModel):
    service_id: int
    name: str
    completed_count: int


class BarberLine(BaseModel):
    barber_id: int
    full_name: str
    working_minutes: float
    completed_minutes: float
    utilization_percent: float | None


class Dashboard(BaseModel):
    generated_at: UtcTime
    date_from: LocalDate
    date_to: LocalDate
    appointments_total: int
    counts_by_status: dict[AppointmentStatus, int]
    revenue_minor: int
    services: list[ServiceLine]
    barbers: list[BarberLine]


class Report(Dashboard):
    daily: list[DailyLine]


def empty_counts() -> dict[AppointmentStatus, int]:
    return {status: 0 for status in AppointmentStatus}


def clipped_minutes(model, start: datetime, end: datetime):
    interval = func.least(model.ends_at, end) - func.greatest(model.starts_at, start)
    return func.sum(func.extract("epoch", interval) / 60).label("minutes")


def barber_lines(session: Session, start: datetime, end: datetime) -> list[BarberLine]:
    if start >= end:
        return []
    shifts = select(WorkInterval.barber_id, clipped_minutes(WorkInterval, start, end)).where(
        WorkInterval.starts_at < end, WorkInterval.ends_at > start,
    ).group_by(WorkInterval.barber_id).subquery()
    visits = select(Appointment.barber_id, clipped_minutes(Appointment, start, end)).where(
        Appointment.starts_at < end, Appointment.ends_at > start, Appointment.status == AppointmentStatus.COMPLETED,
    ).group_by(Appointment.barber_id).subquery()
    query = select(BarberProfile.id, User.full_name, shifts.c.minutes, visits.c.minutes).join(
        User, BarberProfile.user_id == User.id,
    ).outerjoin(shifts, shifts.c.barber_id == BarberProfile.id).outerjoin(
        visits, visits.c.barber_id == BarberProfile.id,
    ).where(or_(shifts.c.barber_id.is_not(None), visits.c.barber_id.is_not(None))).order_by(User.full_name, BarberProfile.id)
    result = []
    for barber_id, name, working, completed in session.execute(query):
        working = working or 0
        completed = completed or 0
        result.append(BarberLine(barber_id=barber_id, full_name=name, working_minutes=round(working, 2),
                                 completed_minutes=round(completed, 2),
                                 utilization_percent=round(100 * completed / working, 2) if working else None))
    return result


def report_for(date_from: LocalDate, date_to: LocalDate, *, daily: bool = False) -> Dashboard | Report:
    start, end = date_bounds(date_from, date_to)
    with session_factory()() as session:
        session.connection(execution_options={"isolation_level": "REPEATABLE READ"})
        session.execute(text("SET TRANSACTION READ ONLY"))
        now = now_utc()
        period = (Appointment.starts_at >= start, Appointment.starts_at < end)
        count = func.count(Appointment.id)
        revenue = func.sum(case((Appointment.status == AppointmentStatus.COMPLETED,
                                 Appointment.price_minor_snapshot), else_=0))
        statuses = empty_counts()
        total_revenue = 0
        totals = select(Appointment.status, count, revenue).where(*period).group_by(Appointment.status)
        for status, quantity, amount in session.execute(totals):
            statuses[AppointmentStatus(status)] = quantity
            total_revenue += int(amount)

        popular = select(Service.id, Service.name, count).join(Appointment).where(
            *period, Appointment.status == AppointmentStatus.COMPLETED,
        ).group_by(Service.id, Service.name).order_by(count.desc(), Service.id)
        services = [ServiceLine(service_id=service_id, name=name, completed_count=quantity)
                    for service_id, name, quantity in session.execute(popular)]
        data = dict(generated_at=now, date_from=date_from, date_to=date_to,
                    appointments_total=sum(statuses.values()), counts_by_status=statuses,
                    revenue_minor=total_revenue, services=services, barbers=barber_lines(session, start, min(end, now)))
        if not daily:
            return Dashboard(**data)

        by_date: dict[LocalDate, DailyLine] = {}
        day = cast(func.timezone(KYIV.key, Appointment.starts_at), Date)
        series = select(day, Appointment.status, count, revenue).where(*period).group_by(day, Appointment.status).order_by(day)
        for local_day, status, quantity, amount in session.execute(series):
            if local_day not in by_date:
                by_date[local_day] = DailyLine(date=local_day, counts_by_status=empty_counts(), revenue_minor=0)
            line = by_date[local_day]
            line.counts_by_status[AppointmentStatus(status)] = quantity
            line.revenue_minor += int(amount)
        return Report(**data, daily=list(by_date.values()))
