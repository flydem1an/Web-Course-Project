from datetime import datetime
from enum import StrEnum

from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKey, Index, Integer, String
from sqlalchemy import column, func, literal_column, text
from sqlalchemy.dialects.postgresql import ExcludeConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class AppointmentStatus(StrEnum):
    BOOKED = "booked"
    CANCELLED = "cancelled"
    COMPLETED = "completed"
    NO_SHOW = "no_show"


appointment_range = func.tstzrange(column("starts_at"), column("ends_at"), literal_column("'[)'"))
reserved_statuses = text("status IN ('booked', 'completed', 'no_show')")


class Appointment(Base):
    __tablename__ = "appointments"
    __table_args__ = (
        CheckConstraint(
            "status IN ('booked', 'cancelled', 'completed', 'no_show')", name="ck_appointments_status"
        ),
        CheckConstraint("price_minor_snapshot >= 0", name="ck_appointments_price"),
        CheckConstraint(
            "duration_minutes_snapshot BETWEEN 1 AND 720 AND "
            "ends_at = starts_at + duration_minutes_snapshot * INTERVAL '1 minute'",
            name="ck_appointments_duration",
        ),
        ExcludeConstraint(
            ("barber_id", "="), (appointment_range, "&&"), using="gist",
            where=reserved_statuses, name="excl_appointments_barber_overlap",
        ),
        ExcludeConstraint(
            ("client_id", "="), (appointment_range, "&&"), using="gist",
            where=reserved_statuses, name="excl_appointments_client_overlap",
        ),
        Index("ix_appointments_barber_start", "barber_id", "starts_at"),
        Index("ix_appointments_client_start", "client_id", "starts_at"),
        Index("ix_appointments_start", "starts_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    barber_id: Mapped[int] = mapped_column(ForeignKey("barber_profiles.id", ondelete="RESTRICT"))
    service_id: Mapped[int] = mapped_column(ForeignKey("services.id", ondelete="RESTRICT"))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(12))
    service_name_snapshot: Mapped[str] = mapped_column(String(120))
    duration_minutes_snapshot: Mapped[int] = mapped_column(Integer)
    price_minor_snapshot: Mapped[int] = mapped_column(BigInteger)
    created_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
