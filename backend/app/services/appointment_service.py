from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.clock import Clock
from app.config import get_settings
from app.exceptions import ConflictError, NotFoundError, ValidationError
from app.models.appointment import Appointment, AppointmentStatus
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.schemas.appointment import AppointmentCreate, AppointmentUpdate


def _to_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _validate_slot_alignment(scheduled_at_utc: datetime) -> None:
    if scheduled_at_utc.minute not in (0, 30) or scheduled_at_utc.second != 0 or scheduled_at_utc.microsecond != 0:
        raise ValidationError(
            code="INVALID_SLOT",
            message="Appointments must be aligned to 30-minute slots (:00 or :30 with zero seconds).",
            field_errors={"scheduled_at": "Select a 30-minute slot (:00 or :30)."},
        )


def _validate_future_slot(scheduled_at_utc: datetime, now_utc: datetime) -> None:
    if scheduled_at_utc <= now_utc:
        raise ValidationError(
            code="PAST_APPOINTMENT",
            message="Appointment time must be in the future.",
            field_errors={"scheduled_at": "Cannot schedule or reschedule an appointment in the past."},
        )


def _raise_booking_conflict(exc: IntegrityError) -> None:
    err_text = str(exc.orig) if exc.orig else str(exc)
    if "patient_id" in err_text or "uq_appointments_patient_slot_scheduled" in err_text:
        raise ConflictError(
            code="PATIENT_DOUBLE_BOOKING",
            message="Patient already has a scheduled appointment in this 30-minute slot.",
            field_errors={"scheduled_at": "Patient is already booked for this slot."},
        ) from exc
    raise ConflictError(
        code="DOCTOR_DOUBLE_BOOKING",
        message="Doctor already has a scheduled appointment in this 30-minute slot.",
        field_errors={"scheduled_at": "Doctor is already booked for this slot."},
    ) from exc


def create_appointment(db: Session, payload: AppointmentCreate, clock: Clock) -> Appointment:
    now = clock.now_utc()
    scheduled_at_utc = _to_utc(payload.scheduled_at)
    _validate_slot_alignment(scheduled_at_utc)
    _validate_future_slot(scheduled_at_utc, now)

    patient = db.get(Patient, payload.patient_id)
    if patient is None:
        raise NotFoundError("Patient", payload.patient_id)
    if patient.is_archived:
        raise ConflictError(
            code="ARCHIVED_PATIENT",
            message="Archived patients cannot be selected for new appointments.",
            field_errors={"patient_id": "Patient is archived."},
        )

    doctor = db.get(Doctor, payload.doctor_id)
    if doctor is None:
        raise NotFoundError("Doctor", payload.doctor_id)
    if doctor.is_archived:
        raise ConflictError(
            code="ARCHIVED_DOCTOR",
            message="Archived doctors cannot be selected for new appointments.",
            field_errors={"doctor_id": "Doctor is archived."},
        )

    appointment = Appointment(
        patient_id=payload.patient_id,
        doctor_id=payload.doctor_id,
        scheduled_at=scheduled_at_utc,
        reason=payload.reason,
        status=AppointmentStatus.SCHEDULED.value,
        created_at=now,
        updated_at=now,
    )
    db.add(appointment)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _raise_booking_conflict(exc)

    return get_appointment(db, appointment.id)


def get_appointment(db: Session, appointment_id: int) -> Appointment:
    stmt = (
        select(Appointment)
        .options(
            joinedload(Appointment.patient),
            joinedload(Appointment.doctor),
            joinedload(Appointment.medical_record),
        )
        .where(Appointment.id == appointment_id)
    )
    appointment = db.scalar(stmt)
    if appointment is None:
        raise NotFoundError("Appointment", appointment_id)
    return appointment


def list_appointments(
    db: Session,
    appointment_date: date | None = None,
    doctor_id: int | None = None,
    patient_id: int | None = None,
    status: AppointmentStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Appointment], int]:
    stmt = select(Appointment).options(
        joinedload(Appointment.patient),
        joinedload(Appointment.doctor),
        joinedload(Appointment.medical_record),
    )

    if appointment_date is not None:
        tz = get_settings().tz
        start_local = datetime.combine(appointment_date, time.min, tzinfo=tz)
        end_local = start_local + timedelta(days=1)
        stmt = stmt.where(
            Appointment.scheduled_at >= start_local.astimezone(timezone.utc),
            Appointment.scheduled_at < end_local.astimezone(timezone.utc),
        )
    if doctor_id is not None:
        stmt = stmt.where(Appointment.doctor_id == doctor_id)
    if patient_id is not None:
        stmt = stmt.where(Appointment.patient_id == patient_id)
    if status is not None:
        stmt = stmt.where(Appointment.status == status.value)

    count_stmt = select(func.count()).select_from(stmt.with_only_columns(Appointment.id).subquery())
    total = db.scalar(count_stmt) or 0
    items = list(
        db.scalars(
            stmt.order_by(Appointment.scheduled_at.asc(), Appointment.id.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return items, total


def update_appointment(
    db: Session, appointment_id: int, payload: AppointmentUpdate, clock: Clock
) -> Appointment:
    appointment = get_appointment(db, appointment_id)
    now = clock.now_utc()
    fields = payload.model_fields_set

    if appointment.status != AppointmentStatus.SCHEDULED.value:
        raise ConflictError(
            code="TERMINAL_APPOINTMENT",
            message=f"Appointments with status '{appointment.status}' cannot be modified.",
        )

    if "status" in fields and payload.status is not None:
        if payload.status == AppointmentStatus.CANCELLED:
            raise ValidationError(
                code="USE_DELETE_TO_CANCEL",
                message="Use DELETE /api/v1/appointments/{id} to cancel a scheduled appointment.",
                field_errors={"status": "Use DELETE to cancel an appointment."},
            )
        if payload.status == AppointmentStatus.COMPLETED:
            if "scheduled_at" in fields and payload.scheduled_at is not None:
                raise ValidationError(
                    code="INVALID_TRANSITION",
                    message="Cannot reschedule and complete an appointment in the same request.",
                )
            if appointment.scheduled_at > now:
                raise ConflictError(
                    code="APPOINTMENT_NOT_STARTED",
                    message="Cannot mark an appointment as COMPLETED before its scheduled start time.",
                )
            appointment.status = AppointmentStatus.COMPLETED.value
            appointment.completed_at = now

    if "scheduled_at" in fields:
        if payload.scheduled_at is None:
            raise ValidationError(
                message="scheduled_at cannot be null.",
                field_errors={"scheduled_at": "Scheduled time is required."},
            )
        if appointment.patient.is_archived:
            raise ConflictError(
                code="ARCHIVED_PATIENT",
                message="Cannot reschedule an appointment for an archived patient.",
            )
        if appointment.doctor.is_archived:
            raise ConflictError(
                code="ARCHIVED_DOCTOR",
                message="Cannot reschedule an appointment for an archived doctor.",
            )
        new_slot_utc = _to_utc(payload.scheduled_at)
        _validate_slot_alignment(new_slot_utc)
        _validate_future_slot(new_slot_utc, now)
        appointment.scheduled_at = new_slot_utc

    if "reason" in fields:
        appointment.reason = payload.reason

    appointment.updated_at = now
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _raise_booking_conflict(exc)

    return get_appointment(db, appointment.id)


def cancel_appointment(db: Session, appointment_id: int, clock: Clock) -> None:
    appointment = get_appointment(db, appointment_id)
    if appointment.status == AppointmentStatus.CANCELLED.value:
        return
    if appointment.status == AppointmentStatus.COMPLETED.value:
        raise ConflictError(
            code="CANNOT_CANCEL_COMPLETED",
            message="Completed appointments cannot be cancelled.",
        )

    now = clock.now_utc()
    appointment.status = AppointmentStatus.CANCELLED.value
    appointment.cancelled_at = now
    appointment.updated_at = now
    db.commit()
