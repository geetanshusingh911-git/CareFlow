import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { ApiError, apiClient } from "../api/client";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { AppointmentStatusBadge } from "../components/StatusBadge";
import type { Appointment, MedicalRecord } from "../types/api";
import {
  buildHospitalSlotIso,
  extractLocalDateAndSlot,
  formatDateTimeInHospitalTz,
  HALF_HOUR_SLOTS,
} from "../utils/datetime";

export function AppointmentDetailPage() {
  const { id } = useParams();
  const appointmentId = Number(id);
  const location = useLocation();
  const flash = (location.state as { flash?: string } | null)?.flash ?? null;

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [medicalRecord, setMedicalRecord] = useState<MedicalRecord | null>(null);
  const [visitDate, setVisitDate] = useState("");
  const [slot, setSlot] = useState("10:00");
  const [reason, setReason] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(flash);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const appt = await apiClient.getAppointment(appointmentId);
      setAppointment(appt);
      const local = extractLocalDateAndSlot(appt.scheduled_at);
      setVisitDate(local.date);
      setSlot(local.slot);
      setReason(appt.reason ?? "");

      if (appt.has_medical_record) {
        const recs = await apiClient.listMedicalRecords({ appointment_id: appt.id, page_size: 1 });
        setMedicalRecord(recs.items[0] ?? null);
      } else {
        setMedicalRecord(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load appointment.");
    } finally {
      setLoading(false);
    }
  }, [appointmentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleReschedule(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    setSuccessMsg(null);

    try {
      await apiClient.updateAppointment(appointmentId, {
        scheduled_at: buildHospitalSlotIso(visitDate, slot),
        reason: reason.trim() ? reason.trim() : null,
      });
      setSuccessMsg("Appointment rescheduled.");
      await loadData();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError("Failed to reschedule appointment.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComplete() {
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiClient.updateAppointment(appointmentId, { status: "COMPLETED" });
      setSuccessMsg("Appointment marked as COMPLETED. You can now add a medical record.");
      await loadData();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to complete appointment.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelAppointment() {
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiClient.cancelAppointment(appointmentId);
      setConfirmCancel(false);
      setSuccessMsg("Appointment cancelled. The 30-minute slot has been released.");
      await loadData();
    } catch (err) {
      setConfirmCancel(false);
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to cancel appointment.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="card">Loading appointment...</div>;
  if (!appointment) {
    return (
      <div className="card">
        <div className="alert alert-error">{error ?? "Appointment not found."}</div>
        <Link to="/appointments" className="btn btn-secondary">
          Back to Appointments
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Appointment #{appointment.id}</h1>
          <p className="page-subtitle">
            <AppointmentStatusBadge status={appointment.status} /> &middot;{" "}
            {formatDateTimeInHospitalTz(appointment.scheduled_at)}
          </p>
        </div>
        <div className="btn-group">
          <Link to="/appointments" className="btn btn-secondary">
            All Appointments
          </Link>
          {appointment.status === "SCHEDULED" && (
            <>
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting}
                onClick={handleComplete}
              >
                Complete Visit
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={submitting}
                onClick={() => setConfirmCancel(true)}
              >
                Cancel Appointment
              </button>
            </>
          )}
          {appointment.status === "COMPLETED" && !medicalRecord && (
            <Link
              to={`/medical-records/new?appointment_id=${appointment.id}`}
              className="btn btn-primary"
            >
              Create Medical Record
            </Link>
          )}
          {medicalRecord && (
            <Link to={`/medical-records/${medicalRecord.id}`} className="btn btn-primary">
              View Medical Record
            </Link>
          )}
        </div>
      </div>

      {successMsg && (
        <div className="alert alert-success" role="status">
          {successMsg}
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Visit Details</h2>
        <div className="detail-grid">
          <div>
            <div className="detail-label">Patient</div>
            <div className="detail-value">
              {appointment.patient ? (
                <Link to={`/patients/${appointment.patient.id}`}>
                  {appointment.patient.full_name} ({appointment.patient.patient_number})
                </Link>
              ) : (
                `Patient #${appointment.patient_id}`
              )}
            </div>
          </div>
          <div>
            <div className="detail-label">Doctor</div>
            <div className="detail-value">
              {appointment.doctor ? (
                <Link to={`/doctors/${appointment.doctor.id}`}>
                  {appointment.doctor.full_name} ({appointment.doctor.specialization})
                </Link>
              ) : (
                `Doctor #${appointment.doctor_id}`
              )}
            </div>
          </div>
          <div>
            <div className="detail-label">Scheduled Slot (IST)</div>
            <div className="detail-value">{formatDateTimeInHospitalTz(appointment.scheduled_at)}</div>
          </div>
          <div>
            <div className="detail-label">Reason</div>
            <div className="detail-value">{appointment.reason ?? "—"}</div>
          </div>
        </div>
      </section>

      {appointment.status === "SCHEDULED" && (
        <section className="card">
          <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Reschedule Appointment</h2>
          <form onSubmit={handleReschedule} noValidate>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="resched-date">New Date *</label>
                <input
                  id="resched-date"
                  type="date"
                  required
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="resched-slot">New 30-Minute Slot (IST) *</label>
                <select
                  id="resched-slot"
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
              <label htmlFor="resched-reason">Visit Reason (optional)</label>
              <textarea
                id="resched-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Updating..." : "Save Reschedule"}
            </button>
          </form>
        </section>
      )}

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel Appointment?"
        message="Cancelling this appointment releases the 30-minute slot for rebooking while keeping the cancelled visit in history."
        confirmLabel="Cancel Appointment"
        busy={submitting}
        onConfirm={handleCancelAppointment}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
}
