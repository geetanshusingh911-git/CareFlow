from datetime import date

from pydantic import BaseModel

from app.schemas.appointment import AppointmentResponse


class DashboardResponse(BaseModel):
    hospital_timezone: str
    today_date: date
    active_patients_count: int
    active_doctors_count: int
    todays_appointments_count: int
    todays_schedule: list[AppointmentResponse]
