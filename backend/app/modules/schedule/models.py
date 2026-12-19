from datetime import date, datetime

from sqlalchemy import BigInteger, CheckConstraint, Date, DateTime, ForeignKey, Index, column, func, literal_column
from sqlalchemy.dialects.postgresql import ExcludeConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class WorkInterval(Base):
    __tablename__ = "work_intervals"
    __table_args__ = (
        CheckConstraint("ends_at > starts_at", name="ck_work_intervals_order"),
        CheckConstraint(
            "starts_at >= (work_date::timestamp AT TIME ZONE 'Europe/Kyiv') AND "
            "ends_at <= ((work_date + 1)::timestamp AT TIME ZONE 'Europe/Kyiv')",
            name="ck_work_intervals_local_date",
        ),
        ExcludeConstraint(
            ("barber_id", "="),
            (func.tstzrange(column("starts_at"), column("ends_at"), literal_column("'[)'")), "&&"),
            using="gist",
            name="excl_work_intervals_barber_overlap",
        ),
        Index("ix_work_intervals_barber_date", "barber_id", "work_date"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    barber_id: Mapped[int] = mapped_column(ForeignKey("barber_profiles.id", ondelete="RESTRICT"))
    work_date: Mapped[date] = mapped_column(Date)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
