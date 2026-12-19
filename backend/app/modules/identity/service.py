from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.identity.models import Role, User
from app.modules.identity.schemas import Credentials, ProfileUpdate, Registration
from app.modules.identity.security import dummy_hash, passwords


def find_by_email(session: Session, email: str) -> User | None:
    return session.scalar(select(User).where(User.email == email))


def register_client(session: Session, registration: Registration) -> User:
    user = User(
        email=registration.email,
        password_hash=passwords.hash(registration.password),
        full_name=registration.full_name,
        phone=registration.phone,
        role=Role.CLIENT,
    )
    session.add(user)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        if exc.orig.diag.constraint_name == "uq_users_email":
            raise ApiError(409, "EMAIL_IN_USE", "Обліковий запис із цією поштою вже існує.") from exc
        raise
    return user


def authenticate(session: Session, credentials: Credentials) -> User:
    user = find_by_email(session, credentials.email)
    hash_to_verify = user.password_hash if user is not None else dummy_hash
    matches = passwords.verify(credentials.password, hash_to_verify)
    if user is None or not matches or not user.is_active:
        raise ApiError(401, "INVALID_CREDENTIALS", "Неправильна електронна пошта або пароль.")
    return user


def update_profile(session: Session, user: User, update: ProfileUpdate) -> User:
    for field, value in update.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    session.commit()
    return user
