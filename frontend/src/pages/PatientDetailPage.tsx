import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { ApiError, apiClient } from "../api/client";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { AppointmentStatusBadge, ArchiveStatusBadge } from "../components/StatusBadge";
import type { Appointment, MedicalRecord, Patient } from "../types/api";
import { formatDateOnly, formatDateTimeInHospitalTz } from "../utils/datetime";

export function PatientDetailPage() {
  const { id } = useParams();
  const patientId = Number(id);
  const location = useLocation();
  const flash = (location.state as { flash?: string } | null)?.flash ?? null;

  const [patient, setPatient] = useState<Patient | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(flash);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, appts, recs] = await Promise.all([
        apiClient.getPatient(patientId),
        apiClient.listAppointments({ patient_id: patientId, page_size: 50 }),
        apiClient.listMedicalRecords({ patient_id: patientId, page_size: 50 }),
      ]);
      setPatient(p);
      setAppointments(appts.items);
      setRecords(recs.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load patient details.");
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleArchive() {
    setArchiving(true);
    setError(null);
    try {
      await apiClient.archivePatient(patientId);
      setConfirmArchive(false);
      setSuccessMsg("Patient archived. Historical appointments and records remain preserved.");
      await loadData();
    } catch (err) {
      setConfirmArchive(false);
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to archive patient.");
      }
    } finally {
      setArchiving(false);
    }
  }

  if (loading) return <div className="card">Loading patient details...</div>;
  if (!patient) {
    return (
      <div className="card">
        <div className="alert alert-error">{error ?? "Patient not found."}</div>
        <Link to="/patients" className="btn btn-secondary">
          Back to Patients
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {patient.full_name}{" "}
            <span style={{ fontSize: "1rem", color: "var(--text-muted)", fontWeight: 500 }}>
              ({patient.patient_number})
            </span>
          </h1>
          <p className="page-subtitle">
            <ArchiveStatusBadge isArchived={patient.is_archived} />
          </p>
        </div>
        <div className="btn-group">
          <Link to="/patients" className="btn btn-secondary">
            All Patients
          </Link>
          <Link to={`/patients/${patient.id}/edit`} className="btn btn-secondary">
            Edit
          </Link>
          {!patient.is_archived && (
            <>
              <Link to={`/appointments/new?patient_id=${patient.id}`} className="btn btn-primary">
                Book Appointment
              </Link>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setConfirmArchive(true)}
              >
                Archive
              </button>
            </>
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
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Demographics</h2>
        <div className="detail-grid">
          <div>
            <div className="detail-label">Patient Number</div>
            <div className="detail-value">{patient.patient_number}</div>
          </div>
          <div>
            <div className="detail-label">Date of Birth</div>
            <div className="detail-value">{formatDateOnly(patient.date_of_birth)}</div>
          </div>
          <div>
            <div className="detail-label">Phone</div>
            <div className="detail-value">{patient.phone}</div>
          </div>
          <div>
            <div className="detail-label">Email</div>
            <div className="detail-value">{patient.email ?? "—"}</div>
          </div>
          <div>
            <div className="detail-label">Address</div>
            <div className="detail-value">{patient.address ?? "—"}</div>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Appointment History</h2>
        {appointments.length === 0 ? (
          <div className="empty-state">No appointments recorded for this patient.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Scheduled Time</th>
                  <th>Doctor</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => (
                  <tr key={appt.id}>
                    <td>{formatDateTimeInHospitalTz(appt.scheduled_at)}</td>
                    <td>
                      {appt.doctor ? (
                        <Link to={`/doctors/${appt.doctor.id}`}>
                          {appt.doctor.full_name} ({appt.doctor.specialization})
                        </Link>
                      ) : (
                        `Doctor #${appt.doctor_id}`
                      )}
                    </td>
                    <td>{appt.reason ?? "—"}</td>
                    <td>
                      <AppointmentStatusBadge status={appt.status} />
                    </td>
                    <td>
                      <Link to={`/appointments/${appt.id}`} className="btn btn-secondary btn-sm">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Medical Records Timeline</h2>
        {records.length === 0 ? (
          <div className="empty-state">No medical records on file for this patient.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Visit Date</th>
                  <th>Diagnosis</th>
                  <th>Doctor</th>
                  <th>Follow-up</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr key={rec.id}>
                    <td>{rec.visit_date ? formatDateTimeInHospitalTz(rec.visit_date) : "—"}</td>
                    <td>{rec.diagnosis}</td>
                    <td>{rec.doctor_name ?? `Doctor #${rec.doctor_id}`}</td>
                    <td>{rec.follow_up_date ? formatDateOnly(rec.follow_up_date) : "—"}</td>
                    <td>
                      <ArchiveStatusBadge isArchived={rec.is_archived} />
                    </td>
                    <td>
                      <Link to={`/medical-records/${rec.id}`} className="btn btn-secondary btn-sm">
                        Open Record
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmArchive}
        title="Archive Patient?"
        message={`Archiving ${patient.full_name} (${patient.patient_number}) prevents new bookings while preserving all historical visits and medical records.`}
        confirmLabel="Archive Patient"
        busy={archiving}
        onConfirm={handleArchive}
        onCancel={() => setConfirmArchive(false)}
      />
    </div>
  );
}
