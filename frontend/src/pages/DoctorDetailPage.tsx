import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { ApiError, apiClient } from "../api/client";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { AppointmentStatusBadge, ArchiveStatusBadge } from "../components/StatusBadge";
import type { Appointment, Doctor } from "../types/api";
import { formatDateTimeInHospitalTz } from "../utils/datetime";

export function DoctorDetailPage() {
  const { id } = useParams();
  const doctorId = Number(id);
  const location = useLocation();
  const flash = (location.state as { flash?: string } | null)?.flash ?? null;

  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(flash);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, appts] = await Promise.all([
        apiClient.getDoctor(doctorId),
        apiClient.listAppointments({ doctor_id: doctorId, page_size: 50 }),
      ]);
      setDoctor(d);
      setAppointments(appts.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load doctor details.");
    } finally {
      setLoading(false);
    }
  }, [doctorId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleArchive() {
    setArchiving(true);
    setError(null);
    try {
      await apiClient.archiveDoctor(doctorId);
      setConfirmArchive(false);
      setSuccessMsg("Doctor archived. Historical appointments remain preserved.");
      await loadData();
    } catch (err) {
      setConfirmArchive(false);
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to archive doctor.");
      }
    } finally {
      setArchiving(false);
    }
  }

  if (loading) return <div className="card">Loading doctor details...</div>;
  if (!doctor) {
    return (
      <div className="card">
        <div className="alert alert-error">{error ?? "Doctor not found."}</div>
        <Link to="/doctors" className="btn btn-secondary">
          Back to Doctors
        </Link>
      </div>
    );
  }

  const upcoming = appointments.filter((a) => a.status === "SCHEDULED");
  const history = appointments.filter((a) => a.status !== "SCHEDULED");

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {doctor.full_name}{" "}
            <span style={{ fontSize: "1rem", color: "var(--text-muted)", fontWeight: 500 }}>
              ({doctor.doctor_number})
            </span>
          </h1>
          <p className="page-subtitle">
            {doctor.specialization} &middot; <ArchiveStatusBadge isArchived={doctor.is_archived} />
          </p>
        </div>
        <div className="btn-group">
          <Link to="/doctors" className="btn btn-secondary">
            All Doctors
          </Link>
          <Link to={`/doctors/${doctor.id}/edit`} className="btn btn-secondary">
            Edit
          </Link>
          {!doctor.is_archived && (
            <>
              <Link to={`/appointments/new?doctor_id=${doctor.id}`} className="btn btn-primary">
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
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Doctor Profile</h2>
        <div className="detail-grid">
          <div>
            <div className="detail-label">Doctor Number</div>
            <div className="detail-value">{doctor.doctor_number}</div>
          </div>
          <div>
            <div className="detail-label">Specialization</div>
            <div className="detail-value">{doctor.specialization}</div>
          </div>
          <div>
            <div className="detail-label">Phone</div>
            <div className="detail-value">{doctor.phone ?? "—"}</div>
          </div>
          <div>
            <div className="detail-label">Email</div>
            <div className="detail-value">{doctor.email ?? "—"}</div>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Upcoming Schedule ({upcoming.length})</h2>
        {upcoming.length === 0 ? (
          <div className="empty-state">No upcoming scheduled appointments.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Scheduled Time</th>
                  <th>Patient</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((appt) => (
                  <tr key={appt.id}>
                    <td>{formatDateTimeInHospitalTz(appt.scheduled_at)}</td>
                    <td>
                      {appt.patient ? (
                        <Link to={`/patients/${appt.patient.id}`}>
                          {appt.patient.full_name} ({appt.patient.patient_number})
                        </Link>
                      ) : (
                        `Patient #${appt.patient_id}`
                      )}
                    </td>
                    <td>
                      <AppointmentStatusBadge status={appt.status} />
                    </td>
                    <td>
                      <Link to={`/appointments/${appt.id}`} className="btn btn-secondary btn-sm">
                        Open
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
        <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Appointment History ({history.length})</h2>
        {history.length === 0 ? (
          <div className="empty-state">No completed or cancelled appointments yet.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Visit Time</th>
                  <th>Patient</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {history.map((appt) => (
                  <tr key={appt.id}>
                    <td>{formatDateTimeInHospitalTz(appt.scheduled_at)}</td>
                    <td>
                      {appt.patient ? (
                        <Link to={`/patients/${appt.patient.id}`}>
                          {appt.patient.full_name} ({appt.patient.patient_number})
                        </Link>
                      ) : (
                        `Patient #${appt.patient_id}`
                      )}
                    </td>
                    <td>
                      <AppointmentStatusBadge status={appt.status} />
                    </td>
                    <td>
                      <Link to={`/appointments/${appt.id}`} className="btn btn-secondary btn-sm">
                        Open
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
        title="Archive Doctor?"
        message={`Archiving ${doctor.full_name} (${doctor.doctor_number}) prevents new bookings while preserving historical appointments.`}
        confirmLabel="Archive Doctor"
        busy={archiving}
        onConfirm={handleArchive}
        onCancel={() => setConfirmArchive(false)}
      />
    </div>
  );
}
