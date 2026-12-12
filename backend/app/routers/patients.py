from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.clock import Clock, get_clock
from app.database import get_db
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.schemas.patient import PatientCreate, PatientResponse, PatientUpdate
from app.services import patient_service

router = APIRouter(prefix="/patients", tags=["Patients"])


@router.get(
    "",
    response_model=PaginatedResponse[PatientResponse],
    summary="List patients with search, archive filter, and pagination",
)
def list_patients(
    search: str | None = Query(default=None, description="Search by name, patient number, phone, or email"),
    is_archived: bool | None = Query(default=None, description="Filter by active (false) or archived (true) status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    items, total = patient_service.list_patients(
        db, search=search, is_archived=is_archived, page=page, page_size=page_size
    )
    return PaginatedResponse(items=items, total=total, page=page, page_size=page_size)


@router.post(
    "",
    response_model=PatientResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new patient",
    responses={422: {"model": ErrorResponse}},
)
def create_patient(
    payload: PatientCreate,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
):
    return patient_service.create_patient(db, payload, clock)


@router.get(
    "/{patient_id}",
    response_model=PatientResponse,
    summary="Get patient details by ID",
    responses={404: {"model": ErrorResponse}},
)
def get_patient(patient_id: int, db: Session = Depends(get_db)):
    return patient_service.get_patient(db, patient_id)


@router.patch(
    "/{patient_id}",
    response_model=PatientResponse,
    summary="Partially update a patient",
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def update_patient(
    patient_id: int,
    payload: PatientUpdate,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
):
    return patient_service.update_patient(db, patient_id, payload, clock)


@router.delete(
    "/{patient_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Archive a patient (idempotent)",
    description=(
        "Archives the patient while preserving historical appointments and medical records. "
        "Blocked with 409 if the patient still has SCHEDULED appointments. "
        "Repeating DELETE on an already-archived patient returns 204."
    ),
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def archive_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
) -> Response:
    patient_service.archive_patient(db, patient_id, clock)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
