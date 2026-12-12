from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.appointment import AppointmentStatus
from app.schemas.patient import _normalize_optional_str


class PatientSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_number: str
    full_name: str
    is_archived: bool


class DoctorSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    doctor_number: str
    full_name: str
    specialization: str
    is_archived: bool


class AppointmentCreate(BaseModel):
    patient_id: int = Field(..., gt=0, examples=[1])
    doctor_id: int = Field(..., gt=0, examples=[1])
    scheduled_at: datetime = Field(
        ...,
        description="ISO-8601 timestamp aligned to :00 or :30 minutes (UTC or offset-aware).",
        examples=["2026-12-15T10:00:00+05:30"],
    )
    reason: str | None = Field(default=None, max_length=500, examples=["Annual health checkup"])

    @field_validator("reason", mode="before")
    @classmethod
    def strip_reason(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_optional_str(v)
        return v


class AppointmentUpdate(BaseModel):
    """Partial update for rescheduling, updating reason, or completing a scheduled appointment."""

    scheduled_at: datetime | None = Field(
        default=None,
        description="New 30-minute slot timestamp (only allowed while SCHEDULED).",
    )
    reason: str | None = Field(default=None, max_length=500)
    status: AppointmentStatus | None = Field(
        default=None,
        description="Transition target. Only COMPLETED is allowed via PATCH; use DELETE to cancel.",
    )

    @field_validator("reason", mode="before")
    @classmethod
    def strip_reason(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_optional_str(v)
        return v


class AppointmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    doctor_id: int
    scheduled_at: datetime
    reason: str | None
    status: AppointmentStatus
    cancelled_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime
    patient: PatientSummary | None = None
    doctor: DoctorSummary | None = None
    has_medical_record: bool = False
