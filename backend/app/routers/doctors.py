from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.clock import Clock, get_clock
from app.database import get_db
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.schemas.doctor import DoctorCreate, DoctorResponse, DoctorUpdate
from app.services import doctor_service

router = APIRouter(prefix="/doctors", tags=["Doctors"])


@router.get(
    "",
    response_model=PaginatedResponse[DoctorResponse],
    summary="List doctors with search, specialization, archive filter, and pagination",
)
def list_doctors(
    search: str | None = Query(default=None, description="Search by name, doctor number, specialization, or email"),
    specialization: str | None = Query(default=None, description="Filter by specialization"),
    is_archived: bool | None = Query(default=None, description="Filter by active (false) or archived (true) status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    items, total = doctor_service.list_doctors(
        db,
        search=search,
        specialization=specialization,
        is_archived=is_archived,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse(items=items, total=total, page=page, page_size=page_size)


@router.post(
    "",
    response_model=DoctorResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a new doctor",
    responses={422: {"model": ErrorResponse}},
)
def create_doctor(
    payload: DoctorCreate,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
):
    return doctor_service.create_doctor(db, payload, clock)


@router.get(
    "/{doctor_id}",
    response_model=DoctorResponse,
    summary="Get doctor details by ID",
    responses={404: {"model": ErrorResponse}},
)
def get_doctor(doctor_id: int, db: Session = Depends(get_db)):
    return doctor_service.get_doctor(db, doctor_id)


@router.patch(
    "/{doctor_id}",
    response_model=DoctorResponse,
    summary="Partially update a doctor",
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def update_doctor(
    doctor_id: int,
    payload: DoctorUpdate,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
):
    return doctor_service.update_doctor(db, doctor_id, payload, clock)


@router.delete(
    "/{doctor_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Archive a doctor (idempotent)",
    description=(
        "Archives the doctor while preserving historical appointments and medical records. "
        "Blocked with 409 if the doctor still has SCHEDULED appointments. "
        "Repeating DELETE on an already-archived doctor returns 204."
    ),
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def archive_doctor(
    doctor_id: int,
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
) -> Response:
    doctor_service.archive_doctor(db, doctor_id, clock)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
