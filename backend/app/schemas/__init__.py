from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentResponse,
    AppointmentUpdate,
    DoctorSummary,
    PatientSummary,
)
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.schemas.dashboard import DashboardResponse
from app.schemas.doctor import DoctorCreate, DoctorResponse, DoctorUpdate
from app.schemas.medical_record import (
    MedicalRecordCreate,
    MedicalRecordResponse,
    MedicalRecordUpdate,
)
from app.schemas.patient import PatientCreate, PatientResponse, PatientUpdate

__all__ = [
    "AppointmentCreate",
    "AppointmentResponse",
    "AppointmentUpdate",
    "DashboardResponse",
    "DoctorCreate",
    "DoctorResponse",
    "DoctorSummary",
    "DoctorUpdate",
    "ErrorResponse",
    "MedicalRecordCreate",
    "MedicalRecordResponse",
    "MedicalRecordUpdate",
    "PaginatedResponse",
    "PatientCreate",
    "PatientResponse",
    "PatientSummary",
    "PatientUpdate",
]
