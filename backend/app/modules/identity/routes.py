from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_session
from app.core.errors import ApiError
from app.modules.identity.models import Role, User
from app.modules.identity.schemas import Credentials, Profile, ProfileUpdate, Registration, Token
from app.modules.identity.security import (
    TOKEN_TTL_SECONDS,
    LoginRateLimit,
    authentication_required,
    issue_token,
    token_user_id,
)
from app.modules.identity.service import authenticate, register_client, update_profile

def disable_caching(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(tags=["Обліковий запис"], dependencies=[Depends(disable_caching)])
bearer = HTTPBearer(auto_error=False)
SessionDependency = Annotated[Session, Depends(get_session)]
login_rate_limit = LoginRateLimit()


def optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    session: SessionDependency,
) -> User | None:
    if credentials is None:
        return None
    user = session.get(User, token_user_id(credentials.credentials))
    if user is None:
        raise authentication_required()
    if not user.is_active:
        raise ApiError(403, "ACCOUNT_INACTIVE", "Цей обліковий запис деактивовано.")
    return user


OptionalUser = Annotated[User | None, Depends(optional_user)]


def get_current_user(user: OptionalUser) -> User:
    if user is None:
        raise authentication_required()
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_client(user: CurrentUser) -> User:
    if user.role != Role.CLIENT:
        raise ApiError(403, "FORBIDDEN", "Ця операція доступна лише клієнту.")
    return user


def require_admin(user: CurrentUser) -> User:
    if user.role != Role.ADMIN:
        raise ApiError(403, "FORBIDDEN", "Ця операція доступна лише адміністратору.")
    return user


def require_barber(user: CurrentUser) -> User:
    if user.role != Role.BARBER:
        raise ApiError(403, "FORBIDDEN", "Ця операція доступна лише майстру.")
    return user


AdminUser = Annotated[User, Depends(require_admin)]
BarberUser = Annotated[User, Depends(require_barber)]
ClientUser = Annotated[User, Depends(require_client)]


@router.post("/auth/register", status_code=201)
def register(data: Registration, session: SessionDependency) -> Profile:
    return Profile.model_validate(register_client(session, data))


@router.post("/auth/login")
def login(data: Credentials, request: Request, session: SessionDependency) -> Token:
    login_rate_limit.check(request.client.host if request.client else "unknown")
    return Token(
        access_token=issue_token(authenticate(session, data)), expires_in=TOKEN_TTL_SECONDS
    )


@router.get("/me")
def me(user: CurrentUser) -> Profile:
    return Profile.model_validate(user)


@router.patch("/me")
def edit_me(
    data: ProfileUpdate, user: Annotated[User, Depends(require_client)], session: SessionDependency,
) -> Profile:
    return Profile.model_validate(update_profile(session, user, data))
