from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from app.modules.identity.schemas import Name, Registration

Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]
Photo = Annotated[str, StringConstraints(max_length=512, pattern=r"^/images/[a-zA-Z0-9_./-]+(#[1-3])?$")]
Duration = Annotated[int, Field(ge=1, le=720)]
Price = Annotated[int, Field(ge=0, le=9_007_199_254_740_991)]


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ServiceInput(InputModel):
    name: Name
    description: Description
    duration_minutes: Duration
    price_minor: Price
    is_active: bool = True


class ServicePatch(InputModel):
    name: Name | None = None
    description: Description | None = None
    duration_minutes: Duration | None = None
    price_minor: Price | None = None
    is_active: bool | None = None

    @field_validator("*")
    @classmethod
    def reject_null(cls, value):
        if value is None:
            raise ValueError("Поле не може бути порожнім.")
        return value


class ServiceItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    description: str
    duration_minutes: int
    price_minor: int


class AdminService(ServiceItem):
    is_active: bool


class BarberInput(Registration):
    bio: Description
    photo_path: Photo | None = None


class BarberPatch(InputModel):
    full_name: Name | None = None
    bio: Description | None = None
    photo_path: Photo | None = None
    is_active: bool | None = None

    @field_validator("full_name", "bio", "is_active")
    @classmethod
    def reject_null(cls, value):
        return ServicePatch.reject_null(value)


class BarberItem(BaseModel):
    id: int
    full_name: str
    bio: str
    photo_path: str | None


class AdminBarber(BarberItem):
    is_active: bool
    service_ids: list[int]


class ServiceAssignments(InputModel):
    service_ids: set[Annotated[int, Field(ge=1, le=2**63 - 1)]] = Field(max_length=500)
