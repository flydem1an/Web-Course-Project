from typing import Annotated

from fastapi import Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session


class PageParams(BaseModel):
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


Pagination = Annotated[PageParams, Query()]


def paginated(session: Session, query, params: PageParams):
    total = session.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0
    offset = (params.page - 1) * params.page_size
    rows = session.execute(query.offset(offset).limit(params.page_size)).all() if offset < total else []
    return rows, total
