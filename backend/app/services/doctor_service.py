from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.clock import Clock
from app.exceptions import ConflictError, NotFoundError, ValidationError
from app.models.appointment import Appointment, AppointmentStatus
from app.models.doctor import Doctor
from app.schemas.doctor import DoctorCreate, DoctorUpdate


def _generate_doctor_number(db: Session, year: int) -> str:
    prefix = f"DOC-{year}-"
    latest = db.scalar(
        select(Doctor.doctor_number)
        .where(Doctor.doctor_number.like(f"{prefix}%"))
        .order_by(Doctor.doctor_number.desc())
        .limit(1)
    )
    if latest:
        seq = int(latest.rsplit("-", 1)[-1]) + 1
    else:
        seq = 1
    return f"{prefix}{seq:04d}"


def create_doctor(db: Session, payload: DoctorCreate, clock: Clock) -> Doctor:
    now = clock.now_utc()
    doctor = Doctor(
        doctor_number=_generate_doctor_number(db, now.year),
        full_name=payload.full_name,
        specialization=payload.specialization,
        phone=payload.phone,
        email=str(payload.email) if payload.email is not None else None,
        is_archived=False,
        created_at=now,
        updated_at=now,
    )
    db.add(doctor)
    db.commit()
    db.refresh(doctor)
    return doctor


def get_doctor(db: Session, doctor_id: int) -> Doctor:
    doctor = db.get(Doctor, doctor_id)
    if doctor is None:
        raise NotFoundError("Doctor", doctor_id)
    return doctor


def list_doctors(
    db: Session,
    search: str | None = None,
    specialization: str | None = None,
    is_archived: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Doctor], int]:
    stmt = select(Doctor)
    if is_archived is not None:
        stmt = stmt.where(Doctor.is_archived == is_archived)
    if specialization:
        stmt = stmt.where(Doctor.specialization.ilike(f"%{specialization.strip()}%"))
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Doctor.full_name.ilike(term),
                Doctor.doctor_number.ilike(term),
                Doctor.specialization.ilike(term),
                Doctor.email.ilike(term),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = list(
        db.scalars(
            stmt.order_by(Doctor.created_at.desc(), Doctor.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return items, total


def update_doctor(
    db: Session, doctor_id: int, payload: DoctorUpdate, clock: Clock
) -> Doctor:
    doctor = get_doctor(db, doctor_id)
    now = clock.now_utc()
    fields = payload.model_fields_set

    if "full_name" in fields:
        if payload.full_name is None:
            raise ValidationError(
                message="Full name cannot be null.",
                field_errors={"full_name": "Full name is required."},
            )
        doctor.full_name = payload.full_name

    if "specialization" in fields:
        if payload.specialization is None:
            raise ValidationError(
                message="Specialization cannot be null.",
                field_errors={"specialization": "Specialization is required."},
            )
        doctor.specialization = payload.specialization

    if "phone" in fields:
        doctor.phone = payload.phone

    if "email" in fields:
        doctor.email = str(payload.email) if payload.email is not None else None

    doctor.updated_at = now
    db.commit()
    db.refresh(doctor)
    return doctor


def archive_doctor(db: Session, doctor_id: int, clock: Clock) -> None:
    doctor = get_doctor(db, doctor_id)
    if doctor.is_archived:
        return

    scheduled_count = db.scalar(
        select(func.count())
        .select_from(Appointment)
        .where(
            Appointment.doctor_id == doctor_id,
            Appointment.status == AppointmentStatus.SCHEDULED.value,
        )
    ) or 0
    if scheduled_count > 0:
        raise ConflictError(
            code="ARCHIVE_BLOCKED_SCHEDULED_APPOINTMENTS",
            message=(
                f"Cannot archive doctor with {scheduled_count} scheduled appointment(s). "
                "Cancel, reschedule, or complete those appointments before archiving."
            ),
        )

    now = clock.now_utc()
    doctor.is_archived = True
    doctor.archived_at = now
    doctor.updated_at = now
    db.commit()
