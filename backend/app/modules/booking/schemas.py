from datetime import date
from typing import Annotated

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from app.modules.booking.models import AppointmentStatus
from app.modules.catalog.schemas import Duration, Price
from app.modules.reviews.models import ReviewStatus
from app.modules.schedule.service import UtcTime

RecordId = Annotated[int, Field(ge=1, le=2**63 - 1)]


class NewAppointment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    service_id: RecordId
    barber_id: RecordId
    starts_at: AwareDatetime
    expected_price_minor: Price
    expected_duration_minutes: Duration


class AdminAppointment(NewAppointment):
    client_id: RecordId


class RescheduleInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    starts_at: AwareDatetime


class Slot(BaseModel):
    starts_at: UtcTime
    ends_at: UtcTime


class Availability(BaseModel):
    date: date
    timezone: str
    duration_minutes: int
    price_minor: int
    slots: list[Slot]


class AppointmentItem(Slot):
    id: int
    service_id: int
    service_name: str
    barber_id: int
    barber_name: str
    status: AppointmentStatus
    duration_minutes: int
    price_minor: int
    can_cancel: bool
    can_reschedule: bool
    can_complete: bool
    can_review: bool = False
    review_status: ReviewStatus | None = None
    client_name: str | None = None
    client_id: int | None = None
