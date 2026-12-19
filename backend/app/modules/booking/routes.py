from datetime import date as LocalDate
from typing import Literal

from fastapi import APIRouter
from sqlalchemy import and_, not_

from app.core.errors import ApiError
from app.core.pagination import Page, Pagination, paginated
from app.core.time import now_utc
from app.modules.booking.models import Appointment, AppointmentStatus
from app.modules.booking.schemas import AppointmentItem, Availability, NewAppointment, RescheduleInput
from app.modules.booking.service import (
    active_client, appointment_item, appointment_query, cancel, create_appointment, day_slots,
    get_appointment, one_item, require_change_allowed, reschedule,
)
from app.modules.identity.models import Role, User
from app.modules.identity.routes import ClientUser, CurrentUser, OptionalUser, SessionDependency
from app.modules.identity.security import authentication_required

router = APIRouter(tags=["Бронювання"])


def require_editor(user: User) -> None:
    if user.role not in {Role.CLIENT, Role.ADMIN}:
        raise ApiError(403, "FORBIDDEN", "Змінити запис може клієнт або адміністратор.")


@router.get("/availability")
def availability(
    barber_id: int, service_id: int, date: LocalDate, session: SessionDependency, user: OptionalUser,
    appointment_id: int | None = None, client_id: int | None = None,
) -> Availability:
    original = None
    if appointment_id is not None or client_id is not None:
        if user is None:
            raise authentication_required()
        require_editor(user)
    if appointment_id is not None:
        if client_id is not None:
            raise ApiError(422, "INVALID_FILTER", "Оберіть запис або клієнта.")
        original = get_appointment(session, appointment_id, user)
        require_change_allowed(original, user, now_utc())
        if original.barber_id != barber_id or original.service_id != service_id:
            raise ApiError(422, "INVALID_FILTER", "Майстер і послуга мають відповідати запису.")
        client_id = original.client_id
        active_client(session, client_id)
    elif client_id is not None:
        if user.role != Role.ADMIN:
            raise ApiError(403, "FORBIDDEN", "Вибір клієнта доступний адміністратору.")
        active_client(session, client_id)
    elif user is not None and user.role == Role.CLIENT:
        client_id = user.id
    return day_slots(session, barber_id, service_id, date, client_id, original)


@router.post("/appointments", status_code=201, response_model_exclude_none=True)
def book(data: NewAppointment, session: SessionDependency, user: ClientUser) -> AppointmentItem:
    return one_item(session, create_appointment(session, user, user.id, data), user)


@router.get("/appointments", response_model_exclude_none=True)
def own_appointments(
    session: SessionDependency, user: ClientUser, pagination: Pagination, view: Literal["upcoming", "history"] = "upcoming",
) -> Page[AppointmentItem]:
    now = now_utc()
    upcoming = and_(Appointment.status == AppointmentStatus.BOOKED, Appointment.ends_at > now)
    query = appointment_query().where(Appointment.client_id == user.id)
    query = (query.where(upcoming).order_by(Appointment.starts_at, Appointment.id) if view == "upcoming"
             else query.where(not_(upcoming)).order_by(Appointment.starts_at.desc(), Appointment.id.desc()))
    rows, total = paginated(session, query, pagination)
    return Page(items=[appointment_item(*row, user, now) for row in rows], total=total, **pagination.model_dump())


@router.get("/appointments/{appointment_id}", response_model_exclude_none=True)
def appointment(appointment_id: int, session: SessionDependency, user: CurrentUser) -> AppointmentItem:
    return one_item(session, get_appointment(session, appointment_id, user), user)


@router.post("/appointments/{appointment_id}/cancel", response_model_exclude_none=True)
def cancel_appointment(appointment_id: int, session: SessionDependency, user: CurrentUser) -> AppointmentItem:
    require_editor(user)
    return one_item(session, cancel(session, user, appointment_id), user)


@router.post("/appointments/{appointment_id}/reschedule", response_model_exclude_none=True)
def reschedule_appointment(
    appointment_id: int, data: RescheduleInput, session: SessionDependency, user: CurrentUser,
) -> AppointmentItem:
    require_editor(user)
    return one_item(session, reschedule(session, user, appointment_id, data.starts_at), user)
