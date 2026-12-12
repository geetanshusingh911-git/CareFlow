from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient

from tests.conftest import MutableClock


def _create_patient(client: TestClient, name: str = "Aarav Sharma", phone: str = "+91-9876543210") -> dict:
    resp = client.post(
        "/api/v1/patients",
        json={
            "full_name": name,
            "date_of_birth": "1994-05-14",
            "phone": phone,
            "email": "aarav@example.org",
            "address": "12 MG Road, Bengaluru",
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def _create_doctor(
    client: TestClient,
    name: str = "Dr. Meera Nair",
    specialization: str = "General Medicine",
) -> dict:
    resp = client.post(
        "/api/v1/doctors",
        json={
            "full_name": name,
            "specialization": specialization,
            "phone": "+91-9845098450",
            "email": "meera@example.org",
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_health_endpoint(client: TestClient):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_patient_crud_patch_null_vs_omitted_and_pagination(client: TestClient):
    p1 = _create_patient(client, "  Aarav Sharma  ")
    p2 = _create_patient(client, "Priya Deshmukh", "+91-9845011223")
    assert p1["patient_number"].startswith("PAT-2026-")
    assert p1["full_name"] == "Aarav Sharma"

    # Pagination & search
    list_resp = client.get("/api/v1/patients", params={"search": "Priya", "page": 1, "page_size": 10})
    assert list_resp.status_code == 200
    body = list_resp.json()
    assert body["total"] == 1
    assert body["page"] == 1
    assert body["page_size"] == 10
    assert body["items"][0]["id"] == p2["id"]

    # Partial update: omit email, explicitly clear address with null
    patch_resp = client.patch(
        f"/api/v1/patients/{p1['id']}",
        json={"phone": "+91-9999900000", "address": None},
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["phone"] == "+91-9999900000"
    assert updated["email"] == "aarav@example.org"
    assert updated["address"] is None

    # Explicit null for non-nullable field must fail 422
    bad_patch = client.patch(f"/api/v1/patients/{p1['id']}", json={"full_name": None})
    assert bad_patch.status_code == 422
    assert bad_patch.json()["code"] == "VALIDATION_ERROR"

    # Missing ID -> 404
    assert client.get("/api/v1/patients/9999").status_code == 404


def test_doctor_crud_and_filters(client: TestClient):
    d1 = _create_doctor(client, "Dr. Meera Nair", "General Medicine")
    d2 = _create_doctor(client, "Dr. Vikram Rao", "Cardiology")
    assert d1["doctor_number"].startswith("DOC-2026-")

    resp = client.get("/api/v1/doctors", params={"specialization": "Cardiology", "is_archived": False})
    assert resp.status_code == 200
    assert resp.json()["total"] == 1
    assert resp.json()["items"][0]["id"] == d2["id"]


def test_invalid_foreign_keys_past_and_slot_boundaries_rejected(client: TestClient):
    patient = _create_patient(client)
    doctor = _create_doctor(client)

    # Non-existent patient/doctor cannot create orphan appointment
    missing_patient = client.post(
        "/api/v1/appointments",
        json={"patient_id": 9999, "doctor_id": doctor["id"], "scheduled_at": "2026-12-15T05:00:00Z"},
    )
    assert missing_patient.status_code == 404

    missing_doctor = client.post(
        "/api/v1/appointments",
        json={"patient_id": patient["id"], "doctor_id": 9999, "scheduled_at": "2026-12-15T05:00:00Z"},
    )
    assert missing_doctor.status_code == 404

    # Past appointment rejected (clock is at 2026-12-15T03:30:00Z)
    past_resp = client.post(
        "/api/v1/appointments",
        json={"patient_id": patient["id"], "doctor_id": doctor["id"], "scheduled_at": "2026-12-15T03:00:00Z"},
    )
    assert past_resp.status_code == 422
    assert past_resp.json()["code"] == "PAST_APPOINTMENT"

    # Invalid slot boundary (:15) rejected
    bad_slot = client.post(
        "/api/v1/appointments",
        json={"patient_id": patient["id"], "doctor_id": doctor["id"], "scheduled_at": "2026-12-15T05:15:00Z"},
    )
    assert bad_slot.status_code == 422
    assert bad_slot.json()["code"] == "INVALID_SLOT"


def test_double_booking_and_concurrent_booking_rejected(client: TestClient):
    p1 = _create_patient(client, "Patient One", "+91-9000000001")
    p2 = _create_patient(client, "Patient Two", "+91-9000000002")
    d1 = _create_doctor(client, "Dr. One", "General Medicine")
    d2 = _create_doctor(client, "Dr. Two", "Pediatrics")
    slot = "2026-12-15T06:00:00Z"

    # Concurrent requests for the same doctor and slot
    def book_for(patient_id: int):
        return client.post(
            "/api/v1/appointments",
            json={"patient_id": patient_id, "doctor_id": d1["id"], "scheduled_at": slot},
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(book_for, p1["id"])
        f2 = pool.submit(book_for, p2["id"])
        statuses = sorted([f1.result().status_code, f2.result().status_code])

    assert statuses == [201, 409]

    # Patient double-booking with a different doctor in the same slot must also return 409
    booked_appts = client.get("/api/v1/appointments").json()["items"]
    booked_patient_id = booked_appts[0]["patient_id"]
    patient_conflict = client.post(
        "/api/v1/appointments",
        json={"patient_id": booked_patient_id, "doctor_id": d2["id"], "scheduled_at": slot},
    )
    assert patient_conflict.status_code == 409
    assert patient_conflict.json()["code"] == "PATIENT_DOUBLE_BOOKING"


def test_cancel_releases_slot_and_reschedule_conflict_preserves_original(client: TestClient):
    p1 = _create_patient(client, "Patient One", "+91-9000000001")
    p2 = _create_patient(client, "Patient Two", "+91-9000000002")
    d1 = _create_doctor(client, "Dr. One", "General Medicine")

    slot_a = "2026-12-15T07:00:00Z"
    slot_b = "2026-12-15T07:30:00Z"

    a1 = client.post(
        "/api/v1/appointments",
        json={"patient_id": p1["id"], "doctor_id": d1["id"], "scheduled_at": slot_a},
    ).json()
    a2 = client.post(
        "/api/v1/appointments",
        json={"patient_id": p2["id"], "doctor_id": d1["id"], "scheduled_at": slot_b},
    ).json()

    # Reschedule a1 into occupied slot_b -> 409, original preserved
    conflict = client.patch(f"/api/v1/appointments/{a1['id']}", json={"scheduled_at": slot_b})
    assert conflict.status_code == 409
    assert client.get(f"/api/v1/appointments/{a1['id']}").json()["scheduled_at"] == slot_a

    # Cancel a2 -> 204 (and repeat DELETE -> 204)
    assert client.delete(f"/api/v1/appointments/{a2['id']}").status_code == 204
    assert client.delete(f"/api/v1/appointments/{a2['id']}").status_code == 204

    # Now a1 can reschedule into slot_b
    resched = client.patch(f"/api/v1/appointments/{a1['id']}", json={"scheduled_at": slot_b})
    assert resched.status_code == 200
    assert resched.json()["scheduled_at"] == slot_b


def test_archiving_rules_and_historical_preservation(client: TestClient, test_clock: MutableClock):
    p = _create_patient(client)
    d = _create_doctor(client)
    slot = "2026-12-15T04:00:00Z"

    appt = client.post(
        "/api/v1/appointments",
        json={"patient_id": p["id"], "doctor_id": d["id"], "scheduled_at": slot},
    ).json()

    # Scheduled appointment blocks archiving patient and doctor
    assert client.delete(f"/api/v1/patients/{p['id']}").status_code == 409
    assert client.delete(f"/api/v1/doctors/{d['id']}").status_code == 409

    # Cannot complete before start time
    early_complete = client.patch(f"/api/v1/appointments/{appt['id']}", json={"status": "COMPLETED"})
    assert early_complete.status_code == 409

    # Advance clock past appointment start time -> complete succeeds
    test_clock.advance(hours=1)
    completed = client.patch(f"/api/v1/appointments/{appt['id']}", json={"status": "COMPLETED"})
    assert completed.status_code == 200
    assert completed.json()["status"] == "COMPLETED"

    # Completed appointment cannot be cancelled
    assert client.delete(f"/api/v1/appointments/{appt['id']}").status_code == 409

    # Now patient and doctor can be archived (idempotent)
    assert client.delete(f"/api/v1/patients/{p['id']}").status_code == 204
    assert client.delete(f"/api/v1/patients/{p['id']}").status_code == 204
    assert client.delete(f"/api/v1/doctors/{d['id']}").status_code == 204

    # Archived patient/doctor cannot be booked
    p_active = _create_patient(client, "Active Patient", "+91-9000000099")
    d_active = _create_doctor(client, "Dr. Active", "Dermatology")
    assert (
        client.post(
            "/api/v1/appointments",
            json={"patient_id": p["id"], "doctor_id": d_active["id"], "scheduled_at": "2026-12-15T08:00:00Z"},
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api/v1/appointments",
            json={"patient_id": p_active["id"], "doctor_id": d["id"], "scheduled_at": "2026-12-15T08:00:00Z"},
        ).status_code
        == 409
    )

    # Historical appointment still preserves patient & doctor info
    hist = client.get(f"/api/v1/appointments/{appt['id']}").json()
    assert hist["patient"]["is_archived"] is True
    assert hist["doctor"]["is_archived"] is True


def test_medical_record_rules_and_dashboard(client: TestClient, test_clock: MutableClock):
    p = _create_patient(client)
    d = _create_doctor(client)
    slot = "2026-12-15T04:00:00Z"

    appt = client.post(
        "/api/v1/appointments",
        json={"patient_id": p["id"], "doctor_id": d["id"], "scheduled_at": slot, "reason": "Fever"},
    ).json()

    # Dashboard reflects today's schedule in Asia/Kolkata
    dash = client.get("/api/v1/dashboard")
    assert dash.status_code == 200
    assert dash.json()["active_patients_count"] == 1
    assert dash.json()["active_doctors_count"] == 1
    assert dash.json()["todays_appointments_count"] == 1

    # Cannot create medical record for SCHEDULED appointment
    not_completed = client.post(
        "/api/v1/medical-records",
        json={"appointment_id": appt["id"], "diagnosis": "Viral fever"},
    )
    assert not_completed.status_code == 409

    # Complete appointment
    test_clock.advance(hours=1)
    assert client.patch(f"/api/v1/appointments/{appt['id']}", json={"status": "COMPLETED"}).status_code == 200

    # Follow-up date before visit date rejected (visit date is 2026-12-15 IST)
    bad_followup = client.post(
        "/api/v1/medical-records",
        json={
            "appointment_id": appt["id"],
            "diagnosis": "Viral fever",
            "follow_up_date": "2026-12-14",
        },
    )
    assert bad_followup.status_code == 422

    # Create valid medical record
    rec_resp = client.post(
        "/api/v1/medical-records",
        json={
            "appointment_id": appt["id"],
            "diagnosis": "Viral fever",
            "symptoms": "Fever 101F",
            "treatment_notes": "Rest and fluids",
            "follow_up_date": "2026-12-20",
        },
    )
    assert rec_resp.status_code == 201
    rec = rec_resp.json()
    assert rec["patient_id"] == p["id"]
    assert rec["doctor_id"] == d["id"]

    # Duplicate create rejected
    dup = client.post(
        "/api/v1/medical-records",
        json={"appointment_id": appt["id"], "diagnosis": "Another diagnosis"},
    )
    assert dup.status_code == 409

    # Archive record -> 204, links preserved, duplicate create still 409
    assert client.delete(f"/api/v1/medical-records/{rec['id']}").status_code == 204
    assert client.delete(f"/api/v1/medical-records/{rec['id']}").status_code == 204
    archived_rec = client.get(f"/api/v1/medical-records/{rec['id']}").json()
    assert archived_rec["is_archived"] is True
    assert archived_rec["patient_id"] == p["id"]
    assert archived_rec["doctor_id"] == d["id"]
    assert (
        client.post(
            "/api/v1/medical-records",
            json={"appointment_id": appt["id"], "diagnosis": "Duplicate after archive"},
        ).status_code
        == 409
    )
