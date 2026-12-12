from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.schemas.patient import _normalize_optional_str, _normalize_required_str


class DoctorCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120, examples=["Dr. Meera Nair"])
    specialization: str = Field(..., min_length=2, max_length=120, examples=["General Medicine"])
    phone: str | None = Field(default=None, min_length=7, max_length=30, examples=["+91-9845012345"])
    email: EmailStr | None = Field(default=None, examples=["meera.nair@example.org"])

    @field_validator("full_name", "specialization", mode="before")
    @classmethod
    def strip_required(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_required_str(v)
        return v

    @field_validator("phone", "email", mode="before")
    @classmethod
    def strip_optional(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_optional_str(v)
        return v


class DoctorUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    specialization: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=7, max_length=30)
    email: EmailStr | None = Field(default=None)

    @field_validator("full_name", "specialization", mode="before")
    @classmethod
    def strip_if_str(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_required_str(v)
        return v

    @field_validator("phone", "email", mode="before")
    @classmethod
    def strip_optional(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_optional_str(v)
        return v


class DoctorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    doctor_number: str
    full_name: str
    specialization: str
    phone: str | None
    email: str | None
    is_archived: bool
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime
