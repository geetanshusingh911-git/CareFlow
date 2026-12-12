from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.clock import Clock
from app.exceptions import ConflictError, NotFoundError, ValidationError
from app.models.appointment import Appointment, AppointmentStatus
from app.models.patient import Patient
from app.schemas.patient import PatientCreate, PatientUpdate


def _generate_patient_number(db: Session, year: int) -> str:
    prefix = f"PAT-{year}-"
    latest = db.scalar(
        select(Patient.patient_number)
        .where(Patient.patient_number.like(f"{prefix}%"))
        .order_by(Patient.patient_number.desc())
        .limit(1)
    )
    if latest:
        seq = int(latest.rsplit("-", 1)[-1]) + 1
    else:
        seq = 1
    return f"{prefix}{seq:04d}"


def create_patient(db: Session, payload: PatientCreate, clock: Clock) -> Patient:
    now = clock.now_utc()
    if payload.date_of_birth > now.date():
        raise ValidationError(
            message="Date of birth cannot be in the future.",
            field_errors={"date_of_birth": "Date of birth cannot be in the future."},
        )

    patient = Patient(
        patient_number=_generate_patient_number(db, now.year),
        full_name=payload.full_name,
        date_of_birth=payload.date_of_birth,
        phone=payload.phone,
        email=str(payload.email) if payload.email is not None else None,
        address=payload.address,
        is_archived=False,
        created_at=now,
        updated_at=now,
    )
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


def get_patient(db: Session, patient_id: int) -> Patient:
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise NotFoundError("Patient", patient_id)
    return patient


def list_patients(
    db: Session,
    search: str | None = None,
    is_archived: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Patient], int]:
    stmt = select(Patient)
    if is_archived is not None:
        stmt = stmt.where(Patient.is_archived == is_archived)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Patient.full_name.ilike(term),
                Patient.patient_number.ilike(term),
                Patient.phone.ilike(term),
                Patient.email.ilike(term),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = list(
        db.scalars(
            stmt.order_by(Patient.created_at.desc(), Patient.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return items, total


def update_patient(
    db: Session, patient_id: int, payload: PatientUpdate, clock: Clock
) -> Patient:
    patient = get_patient(db, patient_id)
    now = clock.now_utc()
    fields = payload.model_fields_set

    if "full_name" in fields:
        if payload.full_name is None:
            raise ValidationError(
                message="Full name cannot be null.",
                field_errors={"full_name": "Full name is required."},
            )
        patient.full_name = payload.full_name

    if "date_of_birth" in fields:
        if payload.date_of_birth is None:
            raise ValidationError(
                message="Date of birth cannot be null.",
                field_errors={"date_of_birth": "Date of birth is required."},
            )
        if payload.date_of_birth > now.date():
            raise ValidationError(
                message="Date of birth cannot be in the future.",
                field_errors={"date_of_birth": "Date of birth cannot be in the future."},
            )
        patient.date_of_birth = payload.date_of_birth

    if "phone" in fields:
        if payload.phone is None:
            raise ValidationError(
                message="Phone cannot be null.",
                field_errors={"phone": "Phone is required."},
            )
        patient.phone = payload.phone

    if "email" in fields:
        patient.email = str(payload.email) if payload.email is not None else None

    if "address" in fields:
        patient.address = payload.address

    patient.updated_at = now
    db.commit()
    db.refresh(patient)
    return patient


def archive_patient(db: Session, patient_id: int, clock: Clock) -> None:
    patient = get_patient(db, patient_id)
    if patient.is_archived:
        return

    scheduled_count = db.scalar(
        select(func.count())
        .select_from(Appointment)
        .where(
            Appointment.patient_id == patient_id,
            Appointment.status == AppointmentStatus.SCHEDULED.value,
        )
    ) or 0
    if scheduled_count > 0:
        raise ConflictError(
            code="ARCHIVE_BLOCKED_SCHEDULED_APPOINTMENTS",
            message=(
                f"Cannot archive patient with {scheduled_count} scheduled appointment(s). "
                "Cancel or complete those appointments before archiving."
            ),
        )

    now = clock.now_utc()
    patient.is_archived = True
    patient.archived_at = now
    patient.updated_at = now
    db.commit()
