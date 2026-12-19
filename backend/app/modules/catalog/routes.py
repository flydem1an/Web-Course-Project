from fastapi import APIRouter, Depends
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from app.core.errors import ApiError
from app.core.pagination import Page, Pagination, paginated
from app.modules.catalog.models import BarberProfile, BarberService, Service
from app.modules.catalog.schemas import (
    AdminBarber, AdminService, BarberInput, BarberItem, BarberPatch,
    ServiceAssignments, ServiceInput, ServiceItem, ServicePatch,
)
from app.modules.catalog.service import (
    admin_barber, assigned_services, barber_item, barber_query, ensure_no_open_bookings, get_barber,
)
from app.modules.identity.models import Role, User
from app.modules.identity.routes import SessionDependency, require_admin
from app.modules.identity.security import passwords

router = APIRouter(tags=["Каталог"])
admin = APIRouter(prefix="/admin", tags=["Каталог · адміністратор"], dependencies=[Depends(require_admin)])


@router.get("/services", response_model=list[ServiceItem])
def services(session: SessionDependency):
    return session.scalars(select(Service).where(Service.is_active).order_by(Service.id)).all()


@router.get("/barbers")
def barbers(session: SessionDependency, service_id: int | None = None) -> list[BarberItem]:
    query = barber_query().where(User.is_active).order_by(BarberProfile.id)
    if service_id is not None:
        query = query.join(BarberService, BarberService.barber_id == BarberProfile.id).join(Service).where(
            BarberService.service_id == service_id, Service.is_active,
        )
    return [barber_item(profile, user) for profile, user in session.execute(query)]


@admin.get("/services", response_model=Page[AdminService])
def all_services(session: SessionDependency, pagination: Pagination):
    rows, total = paginated(session, select(Service).order_by(Service.id), pagination)
    return {"items": [row[0] for row in rows], "total": total, **pagination.model_dump()}


@admin.post("/services", status_code=201, response_model=AdminService)
def add_service(data: ServiceInput, session: SessionDependency):
    resource = Service(**data.model_dump())
    session.add(resource)
    session.commit()
    return resource


@admin.patch("/services/{service_id}", response_model=AdminService)
def change_service(service_id: int, data: ServicePatch, session: SessionDependency):
    resource = session.get(Service, service_id, with_for_update=True)
    if resource is None:
        raise ApiError(404, "SERVICE_NOT_FOUND", "Послугу не знайдено.")
    for name, value in data.model_dump(exclude_unset=True).items():
        setattr(resource, name, value)
    session.commit()
    return resource


@admin.get("/barbers")
def all_barbers(session: SessionDependency, pagination: Pagination) -> Page[AdminBarber]:
    rows, total = paginated(session, barber_query().order_by(BarberProfile.id), pagination)
    assignments = assigned_services(session, [profile.id for profile, _ in rows])
    return Page(items=[admin_barber(profile, user, assignments[profile.id]) for profile, user in rows],
                total=total, **pagination.model_dump())


@admin.post("/barbers", status_code=201)
def add_barber(data: BarberInput, session: SessionDependency) -> AdminBarber:
    user = User(email=data.email, password_hash=passwords.hash(data.password), role=Role.BARBER,
                full_name=data.full_name, phone=data.phone)
    session.add(user)
    try:
        session.flush()
        profile = BarberProfile(user_id=user.id, bio=data.bio, photo_path=data.photo_path)
        session.add(profile)
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        if exc.orig.diag.constraint_name == "uq_users_email":
            raise ApiError(409, "EMAIL_IN_USE", "Обліковий запис із цією поштою вже існує.") from exc
        raise
    return admin_barber(profile, user, [])


@admin.patch("/barbers/{barber_id}")
def change_barber(barber_id: int, data: BarberPatch, session: SessionDependency) -> AdminBarber:
    profile, user = get_barber(session, barber_id, lock=True)
    if data.is_active is False and user.is_active:
        ensure_no_open_bookings(session, barber_id)
    for name, value in data.model_dump(exclude_unset=True).items():
        setattr(user if name in {"full_name", "is_active"} else profile, name, value)
    assignments = assigned_services(session, [barber_id])[barber_id]
    session.commit()
    return admin_barber(profile, user, assignments)


@admin.put("/barbers/{barber_id}/services")
def set_services(barber_id: int, data: ServiceAssignments, session: SessionDependency) -> list[int]:
    get_barber(session, barber_id, lock=True)
    current = set(assigned_services(session, [barber_id])[barber_id])
    removed, added = current - data.service_ids, data.service_ids - current
    if removed:
        ensure_no_open_bookings(session, barber_id, removed)
        session.execute(delete(BarberService).where(
            BarberService.barber_id == barber_id, BarberService.service_id.in_(removed),
        ))
    if added:
        found = set(session.scalars(select(Service.id).where(Service.id.in_(added))))
        if found != added:
            raise ApiError(404, "SERVICE_NOT_FOUND", "Послугу не знайдено.")
        session.add_all(BarberService(barber_id=barber_id, service_id=service_id) for service_id in added)
    session.commit()
    return sorted(data.service_ids)


router.include_router(admin)
