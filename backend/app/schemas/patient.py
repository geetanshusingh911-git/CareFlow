from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def _normalize_optional_str(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


def _normalize_required_str(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Field cannot be blank.")
    return cleaned


class PatientCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120, examples=["Aarav Sharma"])
    date_of_birth: date = Field(..., examples=["1994-05-14"])
    phone: str = Field(..., min_length=7, max_length=30, examples=["+91-9876543210"])
    email: EmailStr | None = Field(default=None, examples=["aarav.sharma@example.org"])
    address: str | None = Field(default=None, max_length=500, examples=["12 MG Road, Bengaluru"])

    @field_validator("full_name", "phone", mode="before")
    @classmethod
    def strip_required(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_required_str(v)
        return v

    @field_validator("email", "address", mode="before")
    @classmethod
    def strip_optional(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_optional_str(v)
        return v


class PatientUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    date_of_birth: date | None = Field(default=None)
    phone: str | None = Field(default=None, min_length=7, max_length=30)
    email: EmailStr | None = Field(default=None)
    address: str | None = Field(default=None, max_length=500)

    @field_validator("full_name", "phone", mode="before")
    @classmethod
    def strip_if_str(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_required_str(v)
        return v

    @field_validator("email", "address", mode="before")
    @classmethod
    def strip_optional(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_optional_str(v)
        return v


class PatientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_number: str
    full_name: str
    date_of_birth: date
    phone: str
    email: str | None
    address: str | None
    is_archived: bool
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime
