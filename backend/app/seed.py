r"""Idempotent demo seed script for the Hospital Management System.

Run from backend/:
    ..\.venv\Scripts\python.exe -m app.seed
"""

from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import select

from app.clock import Clock
from app.config import get_settings
from app.database import SessionLocal
from app.models.appointment import Appointment, AppointmentStatus
from app.models.doctor import Doctor
from app.models.medical_record import MedicalRecord
from app.models.patient import Patient


def _next_half_hour_in_tz(now_local: datetime, hours_ahead: int) -> datetime:
    target = (now_local + timedelta(hours=hours_ahead)).replace(minute=0, second=0, microsecond=0)
    return target.astimezone(timezone.utc)


def seed_demo_data() -> None:
    settings = get_settings()
    tz = settings.tz
    clock = Clock()
    now_utc = clock.now_utc()
    now_local = now_utc.astimezone(tz)

    with SessionLocal() as db:
        existing_patient = db.scalar(
            select(Patient).where(Patient.patient_number == "PAT-2026-0001")
        )
        if existing_patient is not None:
            print("Demo data already seeded. Skipping.")
            return

        patients = [
            Patient(
                patient_number="PAT-2026-0001",
                full_name="Aarav Sharma",
                date_of_birth=date(1994, 5, 14),
                phone="+91-9876543210",
                email="aarav.sharma@example.org",
                address="12 MG Road, Bengaluru",
                is_archived=False,
                created_at=now_utc,
                updated_at=now_utc,
            ),
            Patient(
                patient_number="PAT-2026-0002",
                full_name="Priya Deshmukh",
                date_of_birth=date(1988, 11, 2),
                phone="+91-9845011223",
                email="priya.deshmukh@example.org",
                address="45 Indiranagar 2nd Stage, Bengaluru",
                is_archived=False,
                created_at=now_utc,
                updated_at=now_utc,
            ),
            Patient(
                patient_number="PAT-2026-0003",
                full_name="Rohan Kulkarni",
                date_of_birth=date(2001, 3, 21),
                phone="+91-9900112233",
                email="rohan.k@example.org",
                address="8 Yelahanka New Town, Bengaluru",
                is_archived=False,
                created_at=now_utc,
                updated_at=now_utc,
            ),
            Patient(
                patient_number="PAT-2026-0004",
                full_name="Lakshmi Narayan",
                date_of_birth=date(1972, 8, 9),
                phone="+91-9448099887",
                email=None,
                address="22 Malleswaram 8th Cross, Bengaluru",
                is_archived=False,
                created_at=now_utc,
                updated_at=now_utc,
            ),
        ]
        db.add_all(patients)

        doctors = [
            Doctor(
                doctor_number="DOC-2026-0001",
                full_name="Dr. Meera Nair",
                specialization="General Medicine",
                phone="+91-9845098450",
                email="meera.nair@example.org",
                is_archived=False,
                created_at=now_utc,
                updated_at=now_utc,
            ),
            Doctor(
                doctor_number="DOC-2026-0002",
                full_name="Dr. Vikram Rao",
                specialization="Cardiology",
                phone="+91-9845098451",
                email="vikram.rao@example.org",
                is_archived=False,
                created_at=now_utc,
                updated_at=now_utc,
            ),
            Doctor(
                doctor_number="DOC-2026-0003",
                full_name="Dr. Ananya Hegde",
                specialization="Pediatrics",
                phone="+91-9845098452",
                email="ananya.hegde@example.org",
                is_archived=False,
                created_at=now_utc,
                updated_at=now_utc,
            ),
        ]
        db.add_all(doctors)
        db.flush()

        # 1. Completed visit from 2 days ago with a medical record
        past_visit_local = datetime.combine(
            (now_local - timedelta(days=2)).date(), time(10, 30), tzinfo=tz
        )
        completed_appt = Appointment(
            patient_id=patients[0].id,
            doctor_id=doctors[0].id,
            scheduled_at=past_visit_local.astimezone(timezone.utc),
            reason="Persistent cough and mild fever",
            status=AppointmentStatus.COMPLETED.value,
            completed_at=past_visit_local.astimezone(timezone.utc) + timedelta(minutes=25),
            created_at=now_utc - timedelta(days=3),
            updated_at=now_utc - timedelta(days=2),
        )
        db.add(completed_appt)

        # 2. Today's upcoming appointment (2 hours ahead, or tomorrow morning if late night)
        today_slot_utc = _next_half_hour_in_tz(now_local, hours_ahead=2)
        upcoming_today = Appointment(
            patient_id=patients[1].id,
            doctor_id=doctors[1].id,
            scheduled_at=today_slot_utc,
            reason="Routine blood pressure review",
            status=AppointmentStatus.SCHEDULED.value,
            created_at=now_utc,
            updated_at=now_utc,
        )
        db.add(upcoming_today)

        # 3. Tomorrow's upcoming appointment
        tomorrow_slot_local = datetime.combine(
            (now_local + timedelta(days=1)).date(), time(11, 0), tzinfo=tz
        )
        upcoming_tomorrow = Appointment(
            patient_id=patients[2].id,
            doctor_id=doctors[0].id,
            scheduled_at=tomorrow_slot_local.astimezone(timezone.utc),
            reason="Annual wellness checkup",
            status=AppointmentStatus.SCHEDULED.value,
            created_at=now_utc,
            updated_at=now_utc,
        )
        db.add(upcoming_tomorrow)
        db.flush()

        # Medical record for the completed visit
        record = MedicalRecord(
            appointment_id=completed_appt.id,
            patient_id=completed_appt.patient_id,
            doctor_id=completed_appt.doctor_id,
            diagnosis="Acute viral upper respiratory tract infection",
            symptoms="Low-grade fever (100.2 F), dry cough, mild sore throat for 3 days",
            treatment_notes="Warm saline gargles, adequate hydration, Paracetamol 500mg SOS for fever.",
            follow_up_date=(now_local + timedelta(days=5)).date(),
            is_archived=False,
            created_at=now_utc - timedelta(days=2),
            updated_at=now_utc - timedelta(days=2),
        )
        db.add(record)

        db.commit()
        print("Seeded 4 patients, 3 doctors, 3 appointments, and 1 medical record.")


if __name__ == "__main__":
    seed_demo_data()
