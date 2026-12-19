from typing import Annotated, Literal

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.errors import ApiError
from app.core.pagination import Page, PageParams, Pagination, paginated
from app.core.time import now_utc
from app.modules.booking.models import Appointment, AppointmentStatus
from app.modules.booking.service import get_appointment
from app.modules.identity.models import User
from app.modules.identity.routes import AdminUser, BarberUser, ClientUser, SessionDependency
from app.modules.reviews.models import Review, ReviewStatus
from app.modules.schedule.routes import own_barber_id
from app.modules.schedule.service import UtcTime

router = APIRouter(tags=["Відгуки"])


class ReviewInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rating: int = Field(ge=1, le=5, strict=True)
    comment: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None


class ModerationInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["published", "hidden"]


class PublicReview(BaseModel):
    id: int
    author_name: str
    rating: int
    comment: str | None
    created_at: UtcTime


class ReviewItem(PublicReview):
    appointment_id: int
    barber_id: int
    status: ReviewStatus


def review_item(review: Review, appointment: Appointment, name: str) -> ReviewItem:
    first, *rest = name.split()
    author = f"{first} {rest[-1][0]}." if rest else first
    return ReviewItem(id=review.id, author_name=author, rating=review.rating, comment=review.comment,
                      created_at=review.created_at, appointment_id=review.appointment_id,
                      barber_id=appointment.barber_id, status=review.status)


def review_query():
    return select(Review, Appointment, User.full_name).select_from(Review).join(
        Appointment, Review.appointment_id == Appointment.id,
    ).join(User, Appointment.client_id == User.id)


def list_reviews(session: SessionDependency, pagination: PageParams, status: ReviewStatus | None, barber_id: int | None):
    query = review_query().order_by(Review.created_at.desc(), Review.id.desc())
    if status is not None:
        query = query.where(Review.status == status)
    if barber_id is not None:
        query = query.where(Appointment.barber_id == barber_id)
    rows, total = paginated(session, query, pagination)
    return {"items": [review_item(*row) for row in rows], "total": total, **pagination.model_dump()}


@router.get("/reviews", response_model=Page[PublicReview])
def reviews(session: SessionDependency, pagination: Pagination, barber_id: int | None = None):
    return list_reviews(session, pagination, ReviewStatus.PUBLISHED, barber_id)


@router.get("/barber/reviews", response_model=Page[PublicReview])
def barber_reviews(session: SessionDependency, user: BarberUser, pagination: Pagination):
    return list_reviews(session, pagination, ReviewStatus.PUBLISHED, own_barber_id(session, user))


@router.get("/admin/reviews", response_model=Page[ReviewItem])
def admin_reviews(session: SessionDependency, _: AdminUser, pagination: Pagination, status: ReviewStatus | None = None):
    return list_reviews(session, pagination, status, None)


@router.post("/appointments/{appointment_id}/review", status_code=201)
def add_review(appointment_id: int, data: ReviewInput, session: SessionDependency, user: ClientUser) -> ReviewItem:
    appointment = get_appointment(session, appointment_id, user)
    if appointment.status != AppointmentStatus.COMPLETED:
        raise ApiError(409, "INVALID_STATUS_TRANSITION", "Відгук можна залишити після виконаної послуги.")
    review = Review(appointment_id=appointment.id, rating=data.rating, comment=data.comment or None, status=ReviewStatus.PENDING)
    session.add(review)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        if exc.orig.sqlstate == "23505" and exc.orig.diag.constraint_name == "reviews_appointment_id_key":
            raise ApiError(409, "REVIEW_ALREADY_EXISTS", "Відгук на цей запис уже є.") from exc
        raise
    return review_item(review, appointment, user.full_name)


@router.patch("/admin/reviews/{review_id}")
def moderate_review(review_id: int, data: ModerationInput, session: SessionDependency, user: AdminUser) -> ReviewItem:
    row = session.execute(review_query().where(Review.id == review_id).with_for_update(of=Review)).one_or_none()
    if row is None:
        raise ApiError(404, "REVIEW_NOT_FOUND", "Відгук не знайдено.")
    review, appointment, name = row
    if review.status != data.status:
        review.status = data.status
        review.moderated_at = now_utc()
        review.moderated_by_user_id = user.id
        session.commit()
    return review_item(review, appointment, name)
