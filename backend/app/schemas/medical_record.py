from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.patient import _normalize_optional_str, _normalize_required_str


class MedicalRecordCreate(BaseModel):
    appointment_id: int = Field(..., gt=0, examples=[1])
    diagnosis: str = Field(..., min_length=2, max_length=500, examples=["Viral upper respiratory infection"])
    symptoms: str | None = Field(default=None, max_length=2000, examples=["Mild fever, sore throat"])
    treatment_notes: str | None = Field(
        default=None,
        max_length=2000,
        examples=["Rest, hydration, paracetamol 500mg SOS"],
    )
    follow_up_date: date | None = Field(default=None, examples=["2026-12-22"])

    @field_validator("diagnosis", mode="before")
    @classmethod
    def strip_required(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_required_str(v)
        return v

    @field_validator("symptoms", "treatment_notes", mode="before")
    @classmethod
    def strip_optional(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_optional_str(v)
        return v


class MedicalRecordUpdate(BaseModel):
    diagnosis: str | None = Field(default=None, min_length=2, max_length=500)
    symptoms: str | None = Field(default=None, max_length=2000)
    treatment_notes: str | None = Field(default=None, max_length=2000)
    follow_up_date: date | None = Field(default=None)

    @field_validator("diagnosis", mode="before")
    @classmethod
    def strip_if_str(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_required_str(v)
        return v

    @field_validator("symptoms", "treatment_notes", mode="before")
    @classmethod
    def strip_optional(cls, v: object) -> object:
        if isinstance(v, str):
            return _normalize_optional_str(v)
        return v


class MedicalRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    appointment_id: int
    patient_id: int
    doctor_id: int
    diagnosis: str
    symptoms: str | None
    treatment_notes: str | None
    follow_up_date: date | None
    is_archived: bool
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime
    visit_date: datetime | None = None
    patient_name: str | None = None
    patient_number: str | None = None
    doctor_name: str | None = None
    doctor_specialization: str | None = None
