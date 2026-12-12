from datetime import datetime, time, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.clock import Clock
from app.config import get_settings
from app.models.appointment import Appointment
from app.models.doctor import Doctor
from app.models.patient import Patient


def get_dashboard_summary(db: Session, clock: Clock) -> dict:
    settings = get_settings()
    tz = settings.tz
    now_local = clock.now_utc().astimezone(tz)
    today_local = now_local.date()

    start_local = datetime.combine(today_local, time.min, tzinfo=tz)
    end_local = start_local + timedelta(days=1)
    start_utc = start_local.astimezone(timezone.utc)
    end_utc = end_local.astimezone(timezone.utc)

    active_patients_count = db.scalar(
        select(func.count()).select_from(Patient).where(Patient.is_archived.is_(False))
    ) or 0
    active_doctors_count = db.scalar(
        select(func.count()).select_from(Doctor).where(Doctor.is_archived.is_(False))
    ) or 0

    todays_appointments = list(
        db.scalars(
            select(Appointment)
            .options(
                joinedload(Appointment.patient),
                joinedload(Appointment.doctor),
                joinedload(Appointment.medical_record),
            )
            .where(Appointment.scheduled_at >= start_utc, Appointment.scheduled_at < end_utc)
            .order_by(Appointment.scheduled_at.asc(), Appointment.id.asc())
        )
    )

    return {
        "hospital_timezone": settings.hospital_timezone,
        "today_date": today_local,
        "active_patients_count": active_patients_count,
        "active_doctors_count": active_doctors_count,
        "todays_appointments_count": len(todays_appointments),
        "todays_schedule": todays_appointments,
    }
