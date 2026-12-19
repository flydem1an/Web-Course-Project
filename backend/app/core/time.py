from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from app.core.errors import ApiError

KYIV = ZoneInfo("Europe/Kyiv")
UTC = timezone.utc


def now_utc() -> datetime:
    return datetime.now(UTC)


def midnight(day: date) -> datetime:
    return datetime.combine(day, time.min, KYIV).astimezone(UTC)


def date_bounds(first: date, last: date) -> tuple[datetime, datetime]:
    if first > last or (last - first).days >= 366 or first.year < 1900 or last.year >= 9999:
        raise ApiError(422, "INVALID_DATE_RANGE", "Виберіть період до 366 календарних днів.")
    return midnight(first), midnight(last + timedelta(days=1))


def unique_local_instant(day: date, wall_time: time) -> datetime | None:
    naive = datetime.combine(day, wall_time.replace(tzinfo=None))
    instants = {
        instant for fold in (0, 1)
        if (instant := naive.replace(tzinfo=KYIV, fold=fold).astimezone(UTC))
        .astimezone(KYIV).replace(tzinfo=None) == naive
    }
    return next(iter(instants)) if len(instants) == 1 else None
