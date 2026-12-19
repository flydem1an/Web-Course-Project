from datetime import datetime, time, timedelta

from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.core.time import KYIV, now_utc
from app.modules.catalog.models import BarberProfile, BarberService, Service
from app.modules.identity.models import User
from app.modules.schedule.models import WorkInterval

DEMO_BARBERS = (
    ("demo.barber@example.com", "Марко Приклад", "Класичні стрижки та оформлення бороди."),
    ("demo.barber.2@example.com", "Софія Приклад", "Фейди й текстуровані стрижки."),
    ("demo.barber.3@example.com", "Данило Приклад", "Короткі форми та стрижки машинкою."),
)
DEMO_SERVICES = (
    ("Чоловіча стрижка", "Стрижка, миття та укладання.", 45, 45000),
    ("Оформлення бороди", "Підрівнювання і чистий контур.", 30, 30000),
    ("Стрижка та борода", "Догляд за волоссям і бородою за один візит.", 60, 68000),
    ("Стрижка машинкою", "Охайна коротка форма.", 30, 35000),
)


def seed_demo_catalog(session: Session) -> None:
    catalog = []
    if not session.scalar(select(exists(select(Service.id)))):
        catalog = [Service(name=name, description=description, duration_minutes=minutes, price_minor=price)
                   for name, description, minutes, price in DEMO_SERVICES]
        session.add_all(catalog)
        session.flush()

    today = now_utc().astimezone(KYIV).date()
    for index, (email, _, bio) in enumerate(DEMO_BARBERS):
        profile = session.scalar(select(BarberProfile).join(User).where(User.email == email))
        if profile is None:
            continue
        if profile.bio == "Демонстраційний профіль майстра." and profile.photo_path is None:
            profile.bio = bio
            profile.photo_path = f"/images/portfolio.png#{index + 1}"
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
