from datetime import date

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.clock import Clock, get_clock
from app.database import get_db
from app.models.appointment import Appointment, AppointmentStatus
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentResponse,
    AppointmentUpdate,
    DoctorSummary,
    PatientSummary,
)
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.services import appointment_service

router = APIRouter(prefix="/appointments", tags=["Appointments"])


def _to_response(appt: Appointment) -> AppointmentResponse:
    return AppointmentResponse(
        id=appt.id,
        patient_id=appt.patient_id,
        doctor_id=appt.doctor_id,
        scheduled_at=appt.scheduled_at,
        reason=appt.reason,
        status=AppointmentStatus(appt.status),
        cancelled_at=appt.cancelled_at,
        completed_at=appt.completed_at,
        created_at=appt.created_at,
        updated_at=appt.updated_at,
        patient=PatientSummary.model_validate(appt.patient) if appt.patient else None,
        doctor=DoctorSummary.model_validate(appt.doctor) if appt.doctor else None,
        has_medical_record=appt.medical_record is not None,
    )


@router.get(
    "",
    response_model=PaginatedResponse[AppointmentResponse],
    summary="List appointments with date, doctor, patient, and status filters",
)
def list_appointments(
    appointment_date: date | None = Query(
        default=None,
        alias="date",
        description="Filter by local hospital date (YYYY-MM-DD)",
    ),
    doctor_id: int | None = Query(default=None, gt=0),
    patient_id: int | None = Query(default=None, gt=0),
    status_filter: AppointmentStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    items, total = appointment_service.list_appointments(
        db,
        appointment_date=appointment_date,
        doctor_id=doctor_id,
        patient_id=patient_id,
        status=status_filter,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse(
        items=[_to_response(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post(
    "",
    response_model=AppointmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Book a 30-minute appointment slot",
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
def create_appointment(
    payload: AppointmentCreate,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
):
    appt = appointment_service.create_appointment(db, payload, clock)
    return _to_response(appt)


@router.get(
    "/{appointment_id}",
    response_model=AppointmentResponse,
    summary="Get appointment details by ID",
    responses={404: {"model": ErrorResponse}},
)
def get_appointment(appointment_id: int, db: Session = Depends(get_db)):
    appt = appointment_service.get_appointment(db, appointment_id)
    return _to_response(appt)


@router.patch(
    "/{appointment_id}",
    response_model=AppointmentResponse,
    summary="Reschedule, update reason, or complete a scheduled appointment",
    description=(
        "Reschedules a SCHEDULED appointment to a new future 30-minute slot, updates reason, "
        "or transitions status to COMPLETED once the scheduled start time has arrived. "
        "Cancellation must use DELETE /api/v1/appointments/{id}."
    ),
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
def update_appointment(
    appointment_id: int,
    payload: AppointmentUpdate,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
):
    appt = appointment_service.update_appointment(db, appointment_id, payload, clock)
    return _to_response(appt)


@router.delete(
    "/{appointment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Cancel a scheduled appointment (idempotent)",
    description=(
        "Cancels a SCHEDULED appointment, releasing the 30-minute slot for rebooking while "
        "preserving appointment history. Repeating DELETE on an already-cancelled appointment "
        "returns 204. Rejects cancellation of COMPLETED appointments with 409."
    ),
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def cancel_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
) -> Response:
    appointment_service.cancel_appointment(db, appointment_id, clock)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
