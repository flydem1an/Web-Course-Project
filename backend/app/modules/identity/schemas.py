from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator

from app.modules.identity.models import Role

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)]
Password = Annotated[str, StringConstraints(min_length=12, max_length=128)]


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128, repr=False)

    @field_validator("email", mode="before")
    @classmethod
    def trim_email(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("email")
    @classmethod
    def lower_validated_email(cls, value: str) -> str:
        return value.lower()


class Registration(Credentials):
    password: Password = Field(repr=False)
    full_name: Name
    phone: Phone | None = None


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: Name | None = None
    phone: Phone | None = None

    @field_validator("full_name")
    @classmethod
    def require_name_when_present(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Ім’я є обов’язковим полем.")
        return value


class Profile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    role: Role
    full_name: str
    phone: str | None


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
