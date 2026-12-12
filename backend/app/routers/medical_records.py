from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.clock import Clock, get_clock
from app.database import get_db
from app.models.medical_record import MedicalRecord
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.schemas.medical_record import (
    MedicalRecordCreate,
    MedicalRecordResponse,
    MedicalRecordUpdate,
)
from app.services import medical_record_service

router = APIRouter(prefix="/medical-records", tags=["Medical Records"])


def _to_response(record: MedicalRecord) -> MedicalRecordResponse:
    return MedicalRecordResponse(
        id=record.id,
        appointment_id=record.appointment_id,
        patient_id=record.patient_id,
        doctor_id=record.doctor_id,
        diagnosis=record.diagnosis,
        symptoms=record.symptoms,
        treatment_notes=record.treatment_notes,
        follow_up_date=record.follow_up_date,
        is_archived=record.is_archived,
        archived_at=record.archived_at,
        created_at=record.created_at,
        updated_at=record.updated_at,
        visit_date=record.appointment.scheduled_at if record.appointment else None,
        patient_name=record.patient.full_name if record.patient else None,
        patient_number=record.patient.patient_number if record.patient else None,
        doctor_name=record.doctor.full_name if record.doctor else None,
        doctor_specialization=record.doctor.specialization if record.doctor else None,
    )


@router.get(
    "",
    response_model=PaginatedResponse[MedicalRecordResponse],
    summary="List medical records ordered by visit date (patient timeline)",
)
def list_medical_records(
    patient_id: int | None = Query(default=None, gt=0),
    doctor_id: int | None = Query(default=None, gt=0),
    appointment_id: int | None = Query(default=None, gt=0),
    is_archived: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    items, total = medical_record_service.list_medical_records(
        db,
        patient_id=patient_id,
        doctor_id=doctor_id,
        appointment_id=appointment_id,
        is_archived=is_archived,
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
    response_model=MedicalRecordResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a medical record for a completed appointment",
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
def create_medical_record(
    payload: MedicalRecordCreate,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
):
    record = medical_record_service.create_medical_record(db, payload, clock)
    return _to_response(record)


@router.get(
    "/{record_id}",
    response_model=MedicalRecordResponse,
    summary="Get medical record details by ID",
    responses={404: {"model": ErrorResponse}},
)
def get_medical_record(record_id: int, db: Session = Depends(get_db)):
    record = medical_record_service.get_medical_record(db, record_id)
    return _to_response(record)


@router.patch(
    "/{record_id}",
    response_model=MedicalRecordResponse,
    summary="Partially update a medical record",
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def update_medical_record(
    record_id: int,
    payload: MedicalRecordUpdate,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
):
    record = medical_record_service.update_medical_record(db, record_id, payload, clock)
    return _to_response(record)


@router.delete(
    "/{record_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Archive a medical record (idempotent)",
    description=(
        "Archives the medical record while preserving its appointment, patient, and doctor links. "
        "Repeating DELETE on an already-archived record returns 204. "
        "Creating a duplicate medical record for the same appointment still returns 409."
    ),
    responses={404: {"model": ErrorResponse}},
)
def archive_medical_record(
    record_id: int,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
) -> Response:
    medical_record_service.archive_medical_record(db, record_id, clock)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
