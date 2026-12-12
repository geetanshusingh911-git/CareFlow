import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { ApiError, apiClient } from "../api/client";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ArchiveStatusBadge } from "../components/StatusBadge";
import type { MedicalRecord } from "../types/api";
import { formatDateOnly, formatDateTimeInHospitalTz } from "../utils/datetime";

export function MedicalRecordDetailPage() {
  const { id } = useParams();
  const recordId = Number(id);
  const location = useLocation();
  const flash = (location.state as { flash?: string } | null)?.flash ?? null;

  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(flash);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rec = await apiClient.getMedicalRecord(recordId);
      setRecord(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load medical record.");
    } finally {
      setLoading(false);
    }
  }, [recordId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleArchive() {
    setArchiving(true);
    setError(null);
    try {
      await apiClient.archiveMedicalRecord(recordId);
      setConfirmArchive(false);
      setSuccessMsg("Medical record archived while preserving patient and appointment links.");
      await loadData();
    } catch (err) {
      setConfirmArchive(false);
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to archive medical record.");
      }
    } finally {
      setArchiving(false);
    }
  }

  if (loading) return <div className="card">Loading medical record...</div>;
  if (!record) {
    return (
      <div className="card">
        <div className="alert alert-error">{error ?? "Medical record not found."}</div>
        <Link to="/medical-records" className="btn btn-secondary">
          Back to Medical Records
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Medical Record #{record.id}</h1>
          <p className="page-subtitle">
            <ArchiveStatusBadge isArchived={record.is_archived} /> &middot;{" "}
            {record.visit_date ? `Visit: ${formatDateTimeInHospitalTz(record.visit_date)}` : ""}
          </p>
        </div>
        <div className="btn-group">
          <Link to="/medical-records" className="btn btn-secondary">
            All Records
          </Link>
          <Link to={`/patients/${record.patient_id}`} className="btn btn-secondary">
            Patient Timeline
          </Link>
          <Link to={`/medical-records/${record.id}/edit`} className="btn btn-secondary">
            Edit
          </Link>
          {!record.is_archived && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => setConfirmArchive(true)}
            >
              Archive
            </button>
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
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Clinical Summary</h2>
        <div className="detail-grid" style={{ marginBottom: 16 }}>
          <div>
            <div className="detail-label">Patient</div>
            <div className="detail-value">
              <Link to={`/patients/${record.patient_id}`}>
                {record.patient_name ?? `Patient #${record.patient_id}`} (
                {record.patient_number ?? ""})
              </Link>
            </div>
          </div>
          <div>
            <div className="detail-label">Doctor</div>
            <div className="detail-value">
              <Link to={`/doctors/${record.doctor_id}`}>
                {record.doctor_name ?? `Doctor #${record.doctor_id}`} (
                {record.doctor_specialization ?? ""})
              </Link>
            </div>
          </div>
          <div>
            <div className="detail-label">Appointment</div>
            <div className="detail-value">
              <Link to={`/appointments/${record.appointment_id}`}>
                Appointment #{record.appointment_id}
              </Link>
            </div>
          </div>
          <div>
            <div className="detail-label">Follow-up Date</div>
            <div className="detail-value">
              {record.follow_up_date ? formatDateOnly(record.follow_up_date) : "—"}
            </div>
          </div>
        </div>

        <div className="field">
          <div className="detail-label">Diagnosis</div>
          <div className="detail-value">{record.diagnosis}</div>
        </div>

        <div className="field">
          <div className="detail-label">Symptoms</div>
          <div style={{ whiteSpace: "pre-wrap" }}>{record.symptoms ?? "—"}</div>
        </div>

        <div className="field" style={{ marginBottom: 0 }}>
          <div className="detail-label">Treatment / Prescription Notes</div>
          <div style={{ whiteSpace: "pre-wrap" }}>{record.treatment_notes ?? "—"}</div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmArchive}
        title="Archive Medical Record?"
        message="Archiving this medical record marks it inactive while preserving its patient, doctor, and appointment links."
        confirmLabel="Archive Record"
        busy={archiving}
        onConfirm={handleArchive}
        onCancel={() => setConfirmArchive(false)}
      />
    </div>
  );
}
