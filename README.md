# Hospital Management System 

A local, staff-facing Hospital Management System . It manages patients, doctors, 30-minute appointment slots, and medical records using **synthetic data only** on localhost.

> **Academic Scope Notice:** This application is a local academic demonstration using synthetic patient and clinical data. Production deployment, cloud hosting, authentication, and external hospital/HL7/FHIR integrations are intentionally outside scope.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, React Router
- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0
- **Database:** SQLite with Alembic migrations and `PRAGMA foreign_keys=ON` on every connection
- **Testing:** `pytest` + `httpx` (backend & database integration tests), Vite production build, and browser E2E verification

---

## Project Structure

```text
AI_Hospital_Management_project/
├── backend/
│   ├── alembic/                  # Alembic migration environment & versions
│   ├── alembic.ini               # Alembic configuration
│   ├── app/
│   │   ├── clock.py              # Injectable UTC clock for deterministic tests
│   │   ├── config.py             # Settings (Asia/Kolkata default timezone, SQLite URL)
│   │   ├── database.py           # SQLAlchemy engine, PRAGMA foreign_keys=ON, SessionLocal
│   │   ├── exceptions.py         # Domain/HTTP exceptions -> consistent JSON error shape
│   │   ├── main.py               # FastAPI app, /health, /api/v1 router, CORS, error handlers
│   │   ├── models/               # SQLAlchemy ORM models & partial unique indexes
│   │   ├── routers/              # REST API endpoints (/dashboard, /patients, /doctors, /appointments, /medical-records)
│   │   ├── schemas/              # Pydantic Create/Update/Response/Paginated/Error schemas
│   │   ├── services/             # Business logic (slot rules, archiving, status transitions)
│   │   └── seed.py               # Idempotent synthetic demo seed command
│   ├── requirements.txt
│   └── tests/                    # pytest integration suite against isolated migrated SQLite DB
├── frontend/
│   ├── src/
│   │   ├── api/client.ts         # Shared typed API client (configurable VITE_API_BASE_URL)
│   │   ├── components/           # Layout, StatusBadge, ConfirmDialog
│   │   ├── pages/                # Dashboard, Patients, Doctors, Appointments, Medical Records
│   │   ├── types/api.ts          # TypeScript interfaces matching backend schemas
│   │   └── utils/datetime.ts     # Asia/Kolkata formatting & 30-minute slot helpers
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts            # Dev proxy for /api and /health -> 127.0.0.1:8000
├── docs/
│   ├── REPORT_NOTES.md           # 12-section BMSIT course report notes & rubric mapping
│   └── screenshots/              # Captured demo evidence
└── README.md
```

---

## Prerequisites

- **Windows 10/11** with PowerShell
- **Python 3.12** (`python --version`)
- **Node.js 20+** and **npm** (`node --version`, `npm --version`)

---

## Windows PowerShell Setup & Run Commands

All Python commands call `.\.venv\Scripts\python.exe` directly so PowerShell execution-policy script activation is optional.

### 1. Backend Setup, Migration & Seed

```powershell
# From the repository root:
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt

# Apply Alembic database migrations and seed synthetic demo data:
Set-Location backend
..\.venv\Scripts\python.exe -m alembic upgrade head
..\.venv\Scripts\python.exe -m app.seed
```

### 2. Start the Backend Server

```powershell
# From backend/:
..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **Health Check:** `http://127.0.0.1:8000/health`

### 3. Frontend Setup & Start (New PowerShell Terminal)

```powershell
# From the repository root:
Set-Location frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

- **Staff UI:** `http://127.0.0.1:5173/`

---

## Testing Commands

### Backend Integration Tests (`pytest`)

```powershell
Set-Location backend
..\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Production Build

```powershell
Set-Location frontend
npm run build
```

---

##  Demo Walkthrough

1. **Dashboard (`http://127.0.0.1:5173/`):** Observe live active patient/doctor counts, today's appointment count, and today's schedule in `Asia/Kolkata` without clinical notes exposed on the dashboard.
2. **Register Patient & Add Doctor:** Use **Register Patient** and **Doctors -> Add Doctor** to create new records with auto-generated `PAT-YYYY-NNNN` and `DOC-YYYY-NNNN` numbers.
3. **Book & Conflict Check:** Open **Book Appointment**, select an active patient, active doctor, a future date, and a 30-minute slot. Attempt to book another patient with the same doctor and slot to demonstrate the **HTTP 409 Conflict** error enforced by SQLite's partial unique index.
4. **Cancel & Rebook:** Cancel the first appointment via the confirmation dialog (releases the slot) and rebook that same slot.
5. **Medical Record & Patient Timeline:** Open **Aarav Sharma (`PAT-2026-0001`)** to view his completed visit, open/edit his medical record, reload the browser, and confirm persistence in the patient timeline.
6. **Swagger UI (`http://127.0.0.1:8000/docs`):** Show the `/api/v1` REST endpoints, filters, and `ErrorResponse` schema.
