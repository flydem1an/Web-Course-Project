import argparse
from getpass import getpass

from pydantic import ValidationError
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.database import session_factory
from app.modules.booking.demo import seed_past_visit
from app.modules.catalog.demo import DEMO_BARBERS, seed_demo_catalog
from app.modules.catalog.models import BarberProfile
from app.modules.identity.models import Role, User
from app.modules.identity.schemas import Registration
from app.modules.identity.security import passwords
from app.modules.identity.service import find_by_email

DEMO_USERS = (
    ("demo.client@example.com", "Олексій Приклад", Role.CLIENT),
    ("demo.admin@example.com", "Ірина Приклад", Role.ADMIN),
    *((barber.email, barber.name, Role.BARBER) for barber in DEMO_BARBERS),
)


def read_password() -> str:
    password = getpass("Пароль (12–128 символів): ")
    if not 12 <= len(password) <= 128:
        raise SystemExit("Пароль має містити від 12 до 128 символів.")
    if password != getpass("Повторіть пароль: "):
        raise SystemExit("Паролі не збігаються.")
    return password


def add_user(session: Session, email: str, name: str, password: str, role: Role) -> bool:
    try:
        data = Registration(email=email, password=password, full_name=name)
    except ValidationError:
        raise SystemExit("Перевірте електронну пошту, ім’я та довжину пароля.") from None

    user_id = session.scalar(
        insert(User)
        .values(
            email=data.email, full_name=data.full_name, password_hash=passwords.hash(data.password),
            role=role,
        )
        .on_conflict_do_nothing(index_elements=[User.email])
        .returning(User.id)
    )
    if user_id is None:
        return False
    if role == Role.BARBER:
        session.add(BarberProfile(user_id=user_id, bio="Демонстраційний профіль майстра."))
    return True


def main() -> None:
    parser = argparse.ArgumentParser(description="Початкові облікові записи барбершопу")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("seed-demo", help="створити демонстраційні акаунти для локальної БД")
    admin = commands.add_parser("create-admin", help="створити обліковий запис адміністратора")
    admin.add_argument("--email", required=True)
    admin.add_argument("--name", required=True)
    args = parser.parse_args()
    password = read_password()

    with session_factory().begin() as session:
        if args.command == "create-admin":
            if not add_user(session, args.email, args.name, password, Role.ADMIN):
                raise SystemExit("Обліковий запис із цією поштою вже існує.")
            results = [(args.email, True)]
        else:
            results = []
            for email, name, role in DEMO_USERS:
                created = add_user(session, email, name, password, role)
                if not created:
                    existing = find_by_email(session, email)
                    if existing is None or existing.role != role:
                        raise SystemExit(f"Адреса {email} вже зайнята іншим профілем.")
                results.append((email, created))
            seed_demo_catalog(session)
            session.flush()
            seed_past_visit(session)

    for email, created in results:
        print(f"{email} — {'створено' if created else 'вже існує, пароль збережено'}")


if __name__ == "__main__":
    main()
