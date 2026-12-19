from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.time import now_utc
from app.modules.booking.models import Appointment, AppointmentStatus
from app.modules.catalog.models import BarberProfile, BarberService, Service
from app.modules.catalog.schemas import AdminBarber, BarberItem
from app.modules.identity.models import User


def barber_query():
    return select(BarberProfile, User).join(User, BarberProfile.user_id == User.id)


def get_barber(session: Session, barber_id: int, *, lock: bool = False):
    query = barber_query().where(BarberProfile.id == barber_id)
    if lock:
        # Read the user's current state after acquiring the shared scheduling lock.
        profile = session.scalar(select(BarberProfile).where(BarberProfile.id == barber_id).with_for_update())
        if profile is None:
            raise ApiError(404, "BARBER_NOT_FOUND", "Майстра не знайдено.")
        query = query.execution_options(populate_existing=True)
    row = session.execute(query).one_or_none()
    if row is None:
        raise ApiError(404, "BARBER_NOT_FOUND", "Майстра не знайдено.")
    return row


def assigned_services(session: Session, barber_ids: list[int]) -> dict[int, list[int]]:
    result: dict[int, list[int]] = {barber_id: [] for barber_id in barber_ids}
    if barber_ids:
        for barber_id, service_id in session.execute(
            select(BarberService.barber_id, BarberService.service_id)
            .where(BarberService.barber_id.in_(barber_ids)).order_by(BarberService.service_id)
        ):
            result[barber_id].append(service_id)
    return result


def barber_item(profile: BarberProfile, user: User) -> BarberItem:
    return BarberItem(id=profile.id, full_name=user.full_name, bio=profile.bio, photo_path=profile.photo_path)


def admin_barber(profile: BarberProfile, user: User, services: list[int]) -> AdminBarber:
    return AdminBarber(**barber_item(profile, user).model_dump(), is_active=user.is_active, service_ids=services)


def ensure_no_open_bookings(session: Session, barber_id: int, service_ids: set[int] | None = None) -> None:
    query = select(Appointment.id).where(
        Appointment.barber_id == barber_id,
        Appointment.status == AppointmentStatus.BOOKED,
        Appointment.ends_at > now_utc(),
    )
    if service_ids is not None:
        query = query.where(Appointment.service_id.in_(service_ids))
    if session.scalar(select(exists(query))):
        raise ApiError(409, "FUTURE_APPOINTMENTS_EXIST", "Спочатку перенесіть або скасуйте наявні записи.")
