from sqlalchemy import BigInteger, Boolean, CheckConstraint, ForeignKey, Index, Integer, String, Text, true
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class BarberProfile(Base):
    __tablename__ = "barber_profiles"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), unique=True
    )
    bio: Mapped[str] = mapped_column(Text)
    photo_path: Mapped[str | None] = mapped_column(String(512))


class Service(Base):
    __tablename__ = "services"
    __table_args__ = (
        CheckConstraint("duration_minutes BETWEEN 1 AND 720", name="ck_services_duration"),
        CheckConstraint("price_minor >= 0", name="ck_services_price"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text)
    duration_minutes: Mapped[int] = mapped_column(Integer)
    price_minor: Mapped[int] = mapped_column(BigInteger)
    is_active: Mapped[bool] = mapped_column(Boolean, server_default=true())


class BarberService(Base):
    __tablename__ = "barber_services"
    __table_args__ = (Index("ix_barber_services_service_id", "service_id"),)

    barber_id: Mapped[int] = mapped_column(
        ForeignKey("barber_profiles.id", ondelete="RESTRICT"), primary_key=True
    )
    service_id: Mapped[int] = mapped_column(
        ForeignKey("services.id", ondelete="RESTRICT"), primary_key=True
    )
