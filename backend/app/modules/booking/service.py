from datetime import date, datetime, time, timedelta

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, aliased

from app.core.errors import ApiError
from app.core.settings import get_settings
from app.core.time import KYIV, UTC, date_bounds, now_utc, unique_local_instant
from app.modules.booking.models import Appointment, AppointmentStatus
from app.modules.booking.schemas import AppointmentItem, Availability, NewAppointment, Slot
from app.modules.catalog.models import BarberProfile, BarberService, Service
from app.modules.catalog.service import get_barber
from app.modules.identity.models import Role, User
from app.modules.reviews.models import Review
from app.modules.schedule.models import WorkInterval


def change_allowed(item: Appointment, actor: User, now: datetime) -> bool:
    return (
        item.status == AppointmentStatus.BOOKED and item.starts_at > now
        and (actor.role == Role.ADMIN or (actor.role == Role.CLIENT and item.client_id == actor.id
             and item.starts_at - now >= timedelta(hours=get_settings().booking_change_hours)))
    )


def require_change_allowed(item: Appointment, actor: User, now: datetime) -> None:
    if item.status != AppointmentStatus.BOOKED:
        raise ApiError(409, "INVALID_STATUS_TRANSITION", "Цей запис уже закрито.")
    if not change_allowed(item, actor, now):
        raise ApiError(409, "BOOKING_LOCKED", "Час для скасування або перенесення минув.")


def get_appointment(session: Session, appointment_id: int, actor: User, *, lock: bool = False) -> Appointment:
    query = select(Appointment).where(Appointment.id == appointment_id)
    if actor.role == Role.CLIENT:
        query = query.where(Appointment.client_id == actor.id)
    elif actor.role == Role.BARBER:
        query = query.where(Appointment.barber_id.in_(select(BarberProfile.id).where(BarberProfile.user_id == actor.id)))
    if lock:
        query = query.with_for_update()
    item = session.scalar(query)
    if item is None:
        raise ApiError(404, "APPOINTMENT_NOT_FOUND", "Запис не знайдено.")
    return item


def appointment_query():
    barber_user = aliased(User)
    client = aliased(User)
    return select(Appointment, barber_user.full_name, client.full_name, Review.status).join(
        BarberProfile, Appointment.barber_id == BarberProfile.id,
    ).join(barber_user, BarberProfile.user_id == barber_user.id).join(
        client, Appointment.client_id == client.id,
    ).outerjoin(Review, Review.appointment_id == Appointment.id)


def appointment_item(
    item: Appointment, barber_name: str, client_name: str, review_status: str | None, actor: User, now: datetime,
) -> AppointmentItem:
    editable = change_allowed(item, actor, now)
    return AppointmentItem(
        id=item.id, service_id=item.service_id, service_name=item.service_name_snapshot,
        barber_id=item.barber_id, barber_name=barber_name, starts_at=item.starts_at, ends_at=item.ends_at,
        status=item.status, duration_minutes=item.duration_minutes_snapshot, price_minor=item.price_minor_snapshot,
        can_cancel=editable, can_reschedule=editable,
        can_complete=actor.role != Role.CLIENT and item.status == AppointmentStatus.BOOKED and item.ends_at <= now,
        can_review=actor.role == Role.CLIENT and item.status == AppointmentStatus.COMPLETED and review_status is None,
        review_status=review_status if actor.role == Role.CLIENT else None,
        client_name=client_name if actor.role != Role.CLIENT else None,
        client_id=item.client_id if actor.role == Role.ADMIN else None,
    )


def one_item(session: Session, item: Appointment, actor: User) -> AppointmentItem:
    row = session.execute(appointment_query().where(Appointment.id == item.id)).one()
    return appointment_item(*row, actor, now_utc())


def service_changed() -> ApiError:
    return ApiError(409, "SERVICE_CHANGED", "Умови послуги змінилися. Перевірте актуальну ціну й тривалість.")


def slot_unavailable() -> ApiError:
    return ApiError(409, "SLOT_UNAVAILABLE", "Цей час уже недоступний. Оберіть інший.")


def available_service(session: Session, barber_id: int, service_id: int, *, lock: bool = False) -> Service:
    _, user = get_barber(session, barber_id, lock=lock)
    query = select(Service).join(BarberService).where(
        BarberService.barber_id == barber_id, Service.id == service_id, Service.is_active,
    )
    if lock:
        query = query.with_for_update(read=True, of=Service).execution_options(populate_existing=True)
    service = session.scalar(query) if user.is_active else None
    if service is None:
        raise service_changed()
    return service


def active_client(session: Session, client_id: int, *, lock: bool = False) -> User:
    query = select(User).where(User.id == client_id, User.role == Role.CLIENT, User.is_active)
    if lock:
        query = query.with_for_update().execution_options(populate_existing=True)
    client = session.scalar(query)
    if client is None:
        raise ApiError(404, "CLIENT_NOT_FOUND", "Активного клієнта не знайдено.")
    return client


def in_horizon(day: date, now: datetime) -> bool:
    today = now.astimezone(KYIV).date()
    return 0 <= (day - today).days < get_settings().booking_horizon_days


def occupied_query(barber_id: int, client_id: int | None, start: datetime, end: datetime, skip_id: int | None):
    own = Appointment.barber_id == barber_id
    if client_id is not None:
        own = or_(own, Appointment.client_id == client_id)
    query = select(Appointment.starts_at, Appointment.ends_at).where(
        own, Appointment.starts_at < end, Appointment.ends_at > start,
        Appointment.status != AppointmentStatus.CANCELLED,
    )
    return query.where(Appointment.id != skip_id) if skip_id is not None else query


def day_slots(
    session: Session, barber_id: int, service_id: int, day: date,
    client_id: int | None, original: Appointment | None,
) -> Availability:
    now = now_utc()
    if not in_horizon(day, now):
        raise ApiError(422, "INVALID_BOOKING_DATE", "Оберіть дату в межах періоду бронювання.")
    service = available_service(session, barber_id, service_id)
    day_start, day_end = date_bounds(day, day)
    duration = original.duration_minutes_snapshot if original else service.duration_minutes
    price = original.price_minor_snapshot if original else service.price_minor
    schedule = session.scalars(select(WorkInterval).where(
        WorkInterval.barber_id == barber_id, WorkInterval.work_date == day,
    )).all()
    busy = session.execute(occupied_query(barber_id, client_id, day_start, day_end, original.id if original else None)).all()
    slots = []
    for minute in range(0, 24 * 60, get_settings().booking_step_minutes):
        start = unique_local_instant(day, time(minute // 60, minute % 60))
        if start is None or start <= now:
            continue
        end = start + timedelta(minutes=duration)
        if (any(interval.starts_at <= start and end <= interval.ends_at for interval in schedule)
                and not any(start < busy_end and busy_start < end for busy_start, busy_end in busy)):
            slots.append(Slot(starts_at=start, ends_at=end))
    return Availability(date=day, timezone=KYIV.key, duration_minutes=duration, price_minor=price, slots=slots)


def check_slot(
    session: Session, barber_id: int, client_id: int, start: datetime,
    duration: int, now: datetime, skip_id: int | None = None,
) -> tuple[datetime, datetime]:
    start = start.astimezone(UTC)
    local = start.astimezone(KYIV)
    end = start + timedelta(minutes=duration)
    minute = local.hour * 60 + local.minute
    if (start <= now or not in_horizon(local.date(), now) or local.second or local.microsecond
            or minute % get_settings().booking_step_minutes
            or unique_local_instant(local.date(), local.time()) != start):
        raise slot_unavailable()
    scheduled = session.scalar(select(WorkInterval.id).where(
        WorkInterval.barber_id == barber_id, WorkInterval.work_date == local.date(),
        WorkInterval.starts_at <= start, WorkInterval.ends_at >= end,
    ).limit(1))
    if scheduled is None or session.execute(occupied_query(barber_id, client_id, start, end, skip_id).limit(1)).first():
        raise slot_unavailable()
    return start, end


def commit_booking(session: Session) -> None:
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        if exc.orig.sqlstate == "23P01" and exc.orig.diag.constraint_name in {
            "excl_appointments_barber_overlap", "excl_appointments_client_overlap",
        }:
            raise slot_unavailable() from exc
        raise


def create_appointment(session: Session, actor: User, client_id: int, data: NewAppointment) -> Appointment:
    service = available_service(session, data.barber_id, data.service_id, lock=True)
    active_client(session, client_id, lock=True)
    if (service.price_minor, service.duration_minutes) != (data.expected_price_minor, data.expected_duration_minutes):
        raise service_changed()
    start, end = check_slot(session, data.barber_id, client_id, data.starts_at, service.duration_minutes, now_utc())
    item = Appointment(
        client_id=client_id, barber_id=data.barber_id, service_id=service.id, starts_at=start, ends_at=end,
        status=AppointmentStatus.BOOKED, service_name_snapshot=service.name,
        duration_minutes_snapshot=service.duration_minutes, price_minor_snapshot=service.price_minor,
        created_by_user_id=actor.id,
    )
    session.add(item)
    commit_booking(session)
    return item


def reschedule(session: Session, actor: User, appointment_id: int, start: datetime) -> Appointment:
    item = get_appointment(session, appointment_id, actor, lock=True)
    require_change_allowed(item, actor, now_utc())
    available_service(session, item.barber_id, item.service_id, lock=True)
    active_client(session, item.client_id, lock=True)
    now = now_utc()
    require_change_allowed(item, actor, now)
    item.starts_at, item.ends_at = check_slot(session, item.barber_id, item.client_id, start,
                                             item.duration_minutes_snapshot, now, item.id)
    commit_booking(session)
    return item


def cancel(session: Session, actor: User, appointment_id: int) -> Appointment:
    item = get_appointment(session, appointment_id, actor, lock=True)
    get_barber(session, item.barber_id, lock=True)
    require_change_allowed(item, actor, now_utc())
    item.status = AppointmentStatus.CANCELLED
    commit_booking(session)
    return item


def finish(session: Session, actor: User, appointment_id: int, status: AppointmentStatus) -> Appointment:
    item = get_appointment(session, appointment_id, actor, lock=True)
    get_barber(session, item.barber_id, lock=True)
    if item.status != AppointmentStatus.BOOKED or item.ends_at > now_utc():
        raise ApiError(409, "INVALID_STATUS_TRANSITION", "Закрити можна лише запланований запис після його завершення.")
    item.status = status
    commit_booking(session)
    return item
