from datetime import datetime, time, timedelta
from typing import NamedTuple

from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.core.time import KYIV, now_utc
from app.modules.catalog.models import BarberProfile, BarberService, Service
from app.modules.identity.models import Role, User
from app.modules.schedule.models import WorkInterval

class DemoBarber(NamedTuple):
    email: str
    name: str
    previous_name: str
    photo: str
    bio: str


DEMO_BARBERS = (
    DemoBarber("demo.barber@example.com", "Ендрю", "Марко Приклад", "/images/barber-andrew.jpg",
               "Класичні стрижки та оформлення бороди."),
    DemoBarber("demo.barber.2@example.com", "Енріке", "Софія Приклад", "/images/barber-enrique.jpg",
               "Фейди й текстуровані стрижки."),
    DemoBarber("demo.barber.3@example.com", "Джейк", "Данило Приклад", "/images/barber-jake.jpg",
               "Короткі форми та стрижки машинкою."),
)
DEMO_SERVICES = (
    ("Чоловіча стрижка", "Стрижка, миття та укладання.", 45, 45000),
    ("Оформлення бороди", "Підрівнювання і чистий контур.", 30, 30000),
    ("Стрижка та борода", "Догляд за волоссям і бородою за один візит.", 60, 68000),
    ("Стрижка машинкою", "Охайна коротка форма.", 30, 35000),
)


def sync_demo_barber_profiles(session: Session) -> list[tuple[int, BarberProfile]]:
    profiles = []
    for index, demo in enumerate(DEMO_BARBERS):
        row = session.execute(select(User, BarberProfile).join(BarberProfile).where(
            User.email == demo.email, User.role == Role.BARBER,
        ).with_for_update()).one_or_none()
        if row is None:
            continue
        user, profile = row
        legacy_photo = f"/images/portfolio.png#{index + 1}"
        if user.full_name in {demo.previous_name, demo.name} and profile.photo_path == legacy_photo:
            user.full_name = demo.name
            profile.photo_path = demo.photo
        if user.full_name == demo.name and profile.bio == "Демонстраційний профіль майстра." and profile.photo_path is None:
            profile.bio = demo.bio
            profile.photo_path = demo.photo
        profiles.append((index, profile))
    return profiles


def seed_demo_catalog(session: Session) -> None:
    catalog = []
    if not session.scalar(select(exists(select(Service.id)))):
        catalog = [Service(name=name, description=description, duration_minutes=minutes, price_minor=price)
                   for name, description, minutes, price in DEMO_SERVICES]
        session.add_all(catalog)
        session.flush()

    today = now_utc().astimezone(KYIV).date()
    for index, profile in sync_demo_barber_profiles(session):
        if catalog:
            for service in catalog if index == 0 else (catalog[0], catalog[index + 1]):
                session.add(BarberService(barber_id=profile.id, service_id=service.id))
        if session.scalar(select(exists(select(WorkInterval.id).where(WorkInterval.barber_id == profile.id)))):
            continue
        for offset in range(1, 30):
            day = today + timedelta(days=offset)
            if day.weekday() == 0:
                continue
            for start, end in ((time(10), time(13)), (time(14), time(18))):
                session.add(WorkInterval(barber_id=profile.id, work_date=day,
                    starts_at=datetime.combine(day, start, KYIV), ends_at=datetime.combine(day, end, KYIV)))
