from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.clock import Clock, get_clock
from app.database import get_db
from app.schemas.dashboard import DashboardResponse
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get(
    "",
    response_model=DashboardResponse,
    summary="Get dashboard counts and today's schedule",
)
def get_dashboard(
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
) -> dict:
    return dashboard_service.get_dashboard_summary(db, clock)
