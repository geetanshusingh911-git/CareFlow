from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.clock import Clock
from app.config import get_settings
from app.exceptions import ConflictError, NotFoundError, ValidationError
from app.models.appointment import Appointment, AppointmentStatus
from app.models.medical_record import MedicalRecord
from app.schemas.medical_record import MedicalRecordCreate, MedicalRecordUpdate


def _validate_follow_up(follow_up_date, appointment: Appointment) -> None:
    if follow_up_date is None:
        return
    tz = get_settings().tz
    visit_date = appointment.scheduled_at.astimezone(tz).date()
    if follow_up_date < visit_date:
        raise ValidationError(
            code="INVALID_FOLLOW_UP_DATE",
            message="Follow-up date cannot be earlier than the appointment visit date.",
            field_errors={"follow_up_date": f"Follow-up date must be on or after {visit_date.isoformat()}."},
        )


def create_medical_record(
    db: Session, payload: MedicalRecordCreate, clock: Clock
) -> MedicalRecord:
    appointment = db.get(Appointment, payload.appointment_id)
    if appointment is None:
        raise NotFoundError("Appointment", payload.appointment_id)

    if appointment.status != AppointmentStatus.COMPLETED.value:
        raise ConflictError(
            code="APPOINTMENT_NOT_COMPLETED",
            message="A medical record can only be created for a COMPLETED appointment.",
            field_errors={"appointment_id": "Complete the appointment before creating a medical record."},
        )

    existing = db.scalar(
        select(MedicalRecord).where(MedicalRecord.appointment_id == payload.appointment_id)
    )
    if existing is not None:
        raise ConflictError(
            code="DUPLICATE_MEDICAL_RECORD",
            message="A medical record already exists for this appointment.",
            field_errors={"appointment_id": "This appointment already has a medical record."},
        )

    _validate_follow_up(payload.follow_up_date, appointment)

    now = clock.now_utc()
    record = MedicalRecord(
        appointment_id=appointment.id,
        patient_id=appointment.patient_id,
        doctor_id=appointment.doctor_id,
        diagnosis=payload.diagnosis,
        symptoms=payload.symptoms,
        treatment_notes=payload.treatment_notes,
        follow_up_date=payload.follow_up_date,
        is_archived=False,
        created_at=now,
        updated_at=now,
    )
    db.add(record)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            code="DUPLICATE_MEDICAL_RECORD",
            message="A medical record already exists for this appointment.",
            field_errors={"appointment_id": "This appointment already has a medical record."},
        ) from exc

    return get_medical_record(db, record.id)


def get_medical_record(db: Session, record_id: int) -> MedicalRecord:
    stmt = (
        select(MedicalRecord)
        .options(
            joinedload(MedicalRecord.appointment),
            joinedload(MedicalRecord.patient),
            joinedload(MedicalRecord.doctor),
        )
        .where(MedicalRecord.id == record_id)
    )
    record = db.scalar(stmt)
    if record is None:
        raise NotFoundError("MedicalRecord", record_id)
    return record


def list_medical_records(
    db: Session,
    patient_id: int | None = None,
    doctor_id: int | None = None,
    appointment_id: int | None = None,
    is_archived: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[MedicalRecord], int]:
    stmt = (
        select(MedicalRecord)
        .join(MedicalRecord.appointment)
        .options(
            joinedload(MedicalRecord.appointment),
            joinedload(MedicalRecord.patient),
            joinedload(MedicalRecord.doctor),
        )
    )
    if patient_id is not None:
        stmt = stmt.where(MedicalRecord.patient_id == patient_id)
    if doctor_id is not None:
        stmt = stmt.where(MedicalRecord.doctor_id == doctor_id)
    if appointment_id is not None:
        stmt = stmt.where(MedicalRecord.appointment_id == appointment_id)
    if is_archived is not None:
        stmt = stmt.where(MedicalRecord.is_archived == is_archived)

    total = db.scalar(select(func.count()).select_from(stmt.with_only_columns(MedicalRecord.id).subquery())) or 0
    items = list(
        db.scalars(
            stmt.order_by(Appointment.scheduled_at.desc(), MedicalRecord.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return items, total


def update_medical_record(
    db: Session, record_id: int, payload: MedicalRecordUpdate, clock: Clock
) -> MedicalRecord:
    record = get_medical_record(db, record_id)
    fields = payload.model_fields_set

    if "diagnosis" in fields:
        if payload.diagnosis is None:
            raise ValidationError(
                message="Diagnosis cannot be null.",
                field_errors={"diagnosis": "Diagnosis is required."},
            )
        record.diagnosis = payload.diagnosis

    if "symptoms" in fields:
        record.symptoms = payload.symptoms

    if "treatment_notes" in fields:
        record.treatment_notes = payload.treatment_notes

    if "follow_up_date" in fields:
        _validate_follow_up(payload.follow_up_date, record.appointment)
        record.follow_up_date = payload.follow_up_date

    record.updated_at = clock.now_utc()
    db.commit()
    return get_medical_record(db, record.id)


def archive_medical_record(db: Session, record_id: int, clock: Clock) -> None:
    record = get_medical_record(db, record_id)
    if record.is_archived:
        return
    now = clock.now_utc()
    record.is_archived = True
    record.archived_at = now
    record.updated_at = now
    db.commit()
