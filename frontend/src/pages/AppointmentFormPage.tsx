import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { ApiError, apiClient } from "../api/client";
import type { Doctor, Patient } from "../types/api";
import { buildHospitalSlotIso, getTodayInHospitalTz, HALF_HOUR_SLOTS } from "../utils/datetime";

export function AppointmentFormPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  const [patientId, setPatientId] = useState(searchParams.get("patient_id") ?? "");
  const [doctorId, setDoctorId] = useState(searchParams.get("doctor_id") ?? "");
  const [visitDate, setVisitDate] = useState(getTodayInHospitalTz());
  const [slot, setSlot] = useState("10:00");
  const [reason, setReason] = useState("");

  const [loadingOptions, setLoadingOptions] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    setLoadingOptions(true);
    Promise.all([
      apiClient.listPatients({ is_archived: false, page_size: 100 }),
      apiClient.listDoctors({ is_archived: false, page_size: 100 }),
    ])
      .then(([pRes, dRes]) => {
        if (!active) return;
        setPatients(pRes.items);
        setDoctors(dRes.items);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load active patients and doctors.");
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    if (!patientId || !doctorId) {
      setError("Please select both an active patient and an active doctor.");
      setSubmitting(false);
      return;
    }

    try {
      const created = await apiClient.createAppointment({
        patient_id: Number(patientId),
        doctor_id: Number(doctorId),
        scheduled_at: buildHospitalSlotIso(visitDate, slot),
        reason: reason.trim() ? reason.trim() : null,
      });
      navigate(`/appointments/${created.id}`, {
        state: { flash: "Appointment booked successfully." },
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError("Failed to book appointment.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Book Appointment</h1>
          <p className="page-subtitle">
            Schedule a fixed 30-minute slot in Asia/Kolkata time (active patients &amp; doctors only)
          </p>
        </div>
        <Link to="/appointments" className="btn btn-secondary">
          Back
        </Link>
      </div>

      <div className="card">
        {loadingOptions ? (
          <div>Loading active patients and doctors...</div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <div className="form-grid">
              <div className="field">
                <label htmlFor="booking-patient">Patient *</label>
                <select
                  id="booking-patient"
                  required
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                >
                  <option value="">Select active patient...</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.patient_number})
                    </option>
                  ))}
                </select>
                {fieldErrors.patient_id && <span className="field-error">{fieldErrors.patient_id}</span>}
              </div>

              <div className="field">
                <label htmlFor="booking-doctor">Doctor *</label>
                <select
                  id="booking-doctor"
                  required
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                >
                  <option value="">Select active doctor...</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name} &mdash; {d.specialization}
                    </option>
                  ))}
                </select>
                {fieldErrors.doctor_id && <span className="field-error">{fieldErrors.doctor_id}</span>}
              </div>

              <div className="field">
                <label htmlFor="booking-date">Visit Date *</label>
                <input
                  id="booking-date"
                  type="date"
                  required
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="booking-slot">30-Minute Slot (IST) *</label>
                <select
                  id="booking-slot"
                  required
                  value={slot}
                  onChange={(e) => setSlot(e.target.value)}
                >
                  {HALF_HOUR_SLOTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label} ({s.value})
                    </option>
                  ))}
                </select>
                {fieldErrors.scheduled_at && (
                  <span className="field-error">{fieldErrors.scheduled_at}</span>
                )}
              </div>
            </div>

            <div className="field">
              <label htmlFor="booking-reason">Visit Reason (optional)</label>
              <textarea
                id="booking-reason"
                placeholder="Brief note for the appointment"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              {fieldErrors.reason && <span className="field-error">{fieldErrors.reason}</span>}
            </div>

            <div className="btn-group">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Booking..." : "Confirm Booking"}
              </button>
              <Link to="/appointments" className="btn btn-secondary">
                Cancel
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
