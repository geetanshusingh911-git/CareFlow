from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.config import get_settings
from app.database import SessionLocal
from app.exceptions import AppError
from app.routers import appointments, dashboard, doctors, medical_records, patients

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description=(
        "Local staff-facing Hospital Management System API for BMSIT AI Assisted Software Development (1BCSK307). "
        "Uses synthetic data only."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": exc.code,
            "message": exc.message,
            "field_errors": exc.field_errors,
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    field_errors: dict[str, str] = {}
    for err in exc.errors():
        loc = [str(part) for part in err.get("loc", ()) if part not in ("body", "query", "path")]
        field_name = ".".join(loc) if loc else "request"
        field_errors[field_name] = err.get("msg", "Invalid value")

    return JSONResponse(
        status_code=422,
        content={
            "code": "VALIDATION_ERROR",
            "message": "Invalid input provided.",
            "field_errors": field_errors or None,
        },
    )


@app.get("/health", tags=["Health"], summary="Health check endpoint")
def health_check() -> dict[str, str]:
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "ok", "timezone": settings.hospital_timezone}


api_v1 = APIRouter(prefix=settings.api_v1_prefix)
api_v1.include_router(dashboard.router)
api_v1.include_router(patients.router)
api_v1.include_router(doctors.router)
api_v1.include_router(appointments.router)
api_v1.include_router(medical_records.router)

app.include_router(api_v1)
