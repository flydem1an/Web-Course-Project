from datetime import date

from fastapi import APIRouter

from app.core.errors import ApiError
from app.core.pagination import Page, PageParams, Pagination, paginated
from app.core.time import date_bounds, now_utc
from app.modules.booking.models import Appointment, AppointmentStatus
from app.modules.booking.schemas import AdminAppointment, AppointmentItem
from app.modules.booking.service import appointment_item, appointment_query, create_appointment, finish, one_item
from app.modules.identity.models import Role, User
from app.modules.identity.routes import AdminUser, BarberUser, CurrentUser, SessionDependency
from app.modules.schedule.routes import own_barber_id

router = APIRouter(tags=["Робочі записи"])


def calendar(
    session: SessionDependency, actor: User, pagination: PageParams, date_from: date, date_to: date,
    status: AppointmentStatus | None, barber_id: int | None, client_id: int | None = None,
) -> Page[AppointmentItem]:
    start, end = date_bounds(date_from, date_to)
    query = appointment_query().where(Appointment.starts_at >= start, Appointment.starts_at < end)
    if barber_id is not None:
        query = query.where(Appointment.barber_id == barber_id)
    if client_id is not None:
        query = query.where(Appointment.client_id == client_id)
    if status is not None:
        query = query.where(Appointment.status == status)
    rows, total = paginated(session, query.order_by(Appointment.starts_at, Appointment.id), pagination)
    now = now_utc()
    return Page(items=[appointment_item(*row, actor, now) for row in rows], total=total, **pagination.model_dump())


@router.get("/barber/appointments", response_model_exclude_none=True)
def barber_calendar(
    session: SessionDependency, user: BarberUser, pagination: Pagination, date_from: date, date_to: date,
    status: AppointmentStatus | None = None,
) -> Page[AppointmentItem]:
    return calendar(session, user, pagination, date_from, date_to, status, own_barber_id(session, user))


@router.get("/admin/appointments", response_model_exclude_none=True)
def admin_calendar(
    session: SessionDependency, user: AdminUser, pagination: Pagination, date_from: date, date_to: date,
    status: AppointmentStatus | None = None, barber_id: int | None = None, client_id: int | None = None,
) -> Page[AppointmentItem]:
    return calendar(session, user, pagination, date_from, date_to, status, barber_id, client_id)


@router.post("/admin/appointments", status_code=201, response_model_exclude_none=True)
def admin_book(data: AdminAppointment, session: SessionDependency, user: AdminUser) -> AppointmentItem:
    return one_item(session, create_appointment(session, user, data.client_id, data), user)


@router.post("/appointments/{appointment_id}/complete", response_model_exclude_none=True)
def complete_appointment(appointment_id: int, session: SessionDependency, user: CurrentUser) -> AppointmentItem:
    if user.role not in {Role.BARBER, Role.ADMIN}:
        raise ApiError(403, "FORBIDDEN", "Лише майстер або адміністратор можуть завершити запис.")
    return one_item(session, finish(session, user, appointment_id, AppointmentStatus.COMPLETED), user)


@router.post("/appointments/{appointment_id}/no-show", response_model_exclude_none=True)
def mark_no_show(appointment_id: int, session: SessionDependency, user: AdminUser) -> AppointmentItem:
    return one_item(session, finish(session, user, appointment_id, AppointmentStatus.NO_SHOW), user)
