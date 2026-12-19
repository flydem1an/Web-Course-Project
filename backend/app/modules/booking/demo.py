from datetime import datetime, time, timedelta

from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.core.time import KYIV, now_utc
from app.modules.booking.models import Appointment, AppointmentStatus
from app.modules.catalog.models import BarberProfile, BarberService, Service
from app.modules.identity.models import User
from app.modules.schedule.models import WorkInterval


def seed_past_visit(session: Session) -> None:
    client = session.scalar(select(User).where(User.email == "demo.client@example.com", User.is_active))
    barber = session.scalar(select(BarberProfile).join(User).where(User.email == "demo.barber@example.com", User.is_active))
    if client is None or barber is None or session.scalar(select(exists(select(Appointment.id).where(
        Appointment.client_id == client.id, Appointment.barber_id == barber.id,
    )))):
        return
    service = session.scalar(select(Service).join(BarberService).where(
        BarberService.barber_id == barber.id, Service.is_active,
    ).order_by(Service.id).limit(1))
    if service is None:
        return
    day = now_utc().astimezone(KYIV).date() - timedelta(days=1)
    if session.scalar(select(exists(select(WorkInterval.id).where(
        WorkInterval.barber_id == barber.id, WorkInterval.work_date == day,
    )))):
        return
    start = datetime.combine(day, time(10), KYIV)
    end = start + timedelta(minutes=service.duration_minutes)
    session.add(WorkInterval(barber_id=barber.id, work_date=day, starts_at=start,
                             ends_at=max(end, datetime.combine(day, time(18), KYIV))))
    session.add(Appointment(client_id=client.id, barber_id=barber.id, service_id=service.id,
                            starts_at=start, ends_at=end, status=AppointmentStatus.BOOKED,
                            service_name_snapshot=service.name, duration_minutes_snapshot=service.duration_minutes,
                            price_minor_snapshot=service.price_minor, created_by_user_id=client.id))
