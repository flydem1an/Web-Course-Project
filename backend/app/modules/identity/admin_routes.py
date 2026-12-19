from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import field_validator
from sqlalchemy import or_, select

from app.core.errors import ApiError
from app.core.pagination import Page, Pagination, paginated
from app.modules.identity.models import Role, User
from app.modules.identity.routes import SessionDependency, require_admin
from app.modules.identity.schemas import Profile, ProfileUpdate
from app.modules.identity.service import update_profile

router = APIRouter(prefix="/admin/clients", tags=["Клієнти · адміністратор"], dependencies=[Depends(require_admin)])


class ClientProfile(Profile):
    is_active: bool


class ClientUpdate(ProfileUpdate):
    is_active: bool | None = None

    @field_validator("is_active")
    @classmethod
    def require_active_value(cls, value: bool | None) -> bool:
        if value is None:
            raise ValueError("Вкажіть статус акаунта.")
        return value


@router.get("", response_model=Page[ClientProfile])
def clients(
    session: SessionDependency, pagination: Pagination,
    search: Annotated[str, Query(max_length=254)] = "", is_active: bool | None = None,
):
    query = select(User).where(User.role == Role.CLIENT)
    if search := search.strip():
        query = query.where(or_(
            User.full_name.collate("pg_unicode_fast").icontains(search, autoescape=True),
            User.email.collate("pg_unicode_fast").icontains(search, autoescape=True),
        ))
    if is_active is not None:
        query = query.where(User.is_active == is_active)
    rows, total = paginated(session, query.order_by(User.full_name, User.id), pagination)
    return {"items": [row[0] for row in rows], "total": total, **pagination.model_dump()}


@router.patch("/{client_id}", response_model=ClientProfile)
def edit_client(client_id: int, data: ClientUpdate, session: SessionDependency):
    user = session.scalar(select(User).where(User.id == client_id, User.role == Role.CLIENT).with_for_update())
    if user is None:
        raise ApiError(404, "CLIENT_NOT_FOUND", "Клієнта не знайдено.")
    return update_profile(session, user, data)
