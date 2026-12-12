import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { ApiError, apiClient } from "../api/client";
import type { Appointment } from "../types/api";
import { formatDateTimeInHospitalTz } from "../utils/datetime";

export function MedicalRecordFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [completedAppointments, setCompletedAppointments] = useState<Appointment[]>([]);
  const [appointmentId, setAppointmentId] = useState(searchParams.get("appointment_id") ?? "");
  const [diagnosis, setDiagnosis] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [treatmentNotes, setTreatmentNotes] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    if (isEdit && id) {
      apiClient
        .getMedicalRecord(Number(id))
        .then((rec) => {
          if (!active) return;
          setAppointmentId(String(rec.appointment_id));
          setDiagnosis(rec.diagnosis);
          setSymptoms(rec.symptoms ?? "");
          setTreatmentNotes(rec.treatment_notes ?? "");
          setFollowUpDate(rec.follow_up_date ?? "");
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Failed to load medical record.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      apiClient
        .listAppointments({ status: "COMPLETED", page_size: 100 })
        .then((res) => {
          if (!active) return;
          const available = res.items.filter((a) => !a.has_medical_record);
          setCompletedAppointments(available);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Failed to load completed appointments.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      if (isEdit && id) {
        const saved = await apiClient.updateMedicalRecord(Number(id), {
          diagnosis,
          symptoms: symptoms.trim() ? symptoms.trim() : null,
          treatment_notes: treatmentNotes.trim() ? treatmentNotes.trim() : null,
          follow_up_date: followUpDate || null,
        });
        navigate(`/medical-records/${saved.id}`, {
          state: { flash: "Medical record updated successfully." },
        });
      } else {
        if (!appointmentId) {
          setError("Please select a completed appointment.");
          setSubmitting(false);
          return;
        }
        const saved = await apiClient.createMedicalRecord({
          appointment_id: Number(appointmentId),
          diagnosis,
          symptoms: symptoms.trim() ? symptoms.trim() : null,
          treatment_notes: treatmentNotes.trim() ? treatmentNotes.trim() : null,
          follow_up_date: followUpDate || null,
        });
        navigate(`/medical-records/${saved.id}`, {
          state: { flash: "Medical record created successfully." },
        });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError("Failed to save medical record.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isEdit ? "Edit Medical Record" : "New Medical Record"}</h1>
          <p className="page-subtitle">
            {isEdit
              ? "Update clinical diagnosis, symptoms, and prescription notes"
              : "Record diagnosis and treatment notes for a completed appointment"}
          </p>
        </div>
        <Link to={isEdit ? `/medical-records/${id}` : "/medical-records"} className="btn btn-secondary">
          Back
        </Link>
      </div>

      <div className="card">
        {loading ? (
          <div>Loading form...</div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            {!isEdit && (
              <div className="field">
                <label htmlFor="mr-appointment">Completed Appointment *</label>
                <select
                  id="mr-appointment"
                  required
                  value={appointmentId}
                  onChange={(e) => setAppointmentId(e.target.value)}
                >
                  <option value="">Select a completed visit...</option>
                  {completedAppointments.map((a) => (
                    <option key={a.id} value={a.id}>
                      #{a.id} &middot; {formatDateTimeInHospitalTz(a.scheduled_at)} &middot;{" "}
                      {a.patient?.full_name ?? `Patient #${a.patient_id}`} with{" "}
                      {a.doctor?.full_name ?? `Doctor #${a.doctor_id}`}
                    </option>
                  ))}
                </select>
                {fieldErrors.appointment_id && (
                  <span className="field-error">{fieldErrors.appointment_id}</span>
                )}
              </div>
            )}

            <div className="form-grid">
              <div className="field">
                <label htmlFor="mr-diagnosis">Diagnosis *</label>
                <input
                  id="mr-diagnosis"
                  type="text"
                  required
                  placeholder="e.g. Acute viral upper respiratory infection"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                />
                {fieldErrors.diagnosis && <span className="field-error">{fieldErrors.diagnosis}</span>}
              </div>

              <div className="field">
                <label htmlFor="mr-followup">Follow-up Date (optional)</label>
                <input
                  id="mr-followup"
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                />
                {fieldErrors.follow_up_date && (
                  <span className="field-error">{fieldErrors.follow_up_date}</span>
                )}
              </div>
            </div>

            <div className="field">
              <label htmlFor="mr-symptoms">Symptoms (optional)</label>
              <textarea
                id="mr-symptoms"
                placeholder="Observed symptoms reported during the visit"
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="mr-treatment">Treatment / Prescription Notes (optional)</label>
              <textarea
                id="mr-treatment"
                placeholder="Medications, dosage, and clinical instructions"
                value={treatmentNotes}
                onChange={(e) => setTreatmentNotes(e.target.value)}
              />
            </div>

            <div className="btn-group">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Saving..." : isEdit ? "Save Changes" : "Save Medical Record"}
              </button>
              <Link
                to={isEdit ? `/medical-records/${id}` : "/medical-records"}
                className="btn btn-secondary"
              >
                Cancel
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
