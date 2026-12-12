import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarPlus, UserPlus } from "lucide-react";

import { apiClient } from "../api/client";
import { AppointmentStatusBadge } from "../components/StatusBadge";
import type { DashboardSummary } from "../types/api";
import { formatDateOnly, formatDateTimeInHospitalTz } from "../utils/datetime";

export function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .getDashboard()
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load dashboard.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Staff Dashboard</h1>
          <p className="page-subtitle">
            {data
              ? `Schedule for ${formatDateOnly(data.today_date)} (${data.hospital_timezone})`
              : "Overview of active staff, patients, and today's appointments"}
          </p>
        </div>
        <div className="btn-group">
          <Link to="/patients/new" className="btn btn-secondary">
            <UserPlus size={16} aria-hidden="true" />
            Register Patient
          </Link>
          <Link to="/appointments/new" className="btn btn-primary">
            <CalendarPlus size={16} aria-hidden="true" />
            Book Appointment
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card">Loading dashboard metrics...</div>
      ) : data ? (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Active Patients</div>
              <div className="stat-value" data-testid="stat-active-patients">
                {data.active_patients_count}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Active Doctors</div>
              <div className="stat-value" data-testid="stat-active-doctors">
                {data.active_doctors_count}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Today&apos;s Appointments</div>
              <div className="stat-value" data-testid="stat-todays-appointments">
                {data.todays_appointments_count}
              </div>
            </div>
          </div>

          <section className="card">
            <div className="page-header" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: "1.12rem" }}>Today&apos;s Schedule</h2>
              <Link to="/appointments" className="btn btn-secondary btn-sm">
                View All Appointments
              </Link>
            </div>

            {data.todays_schedule.length === 0 ? (
              <div className="empty-state">No appointments scheduled for today.</div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Patient</th>
                      <th>Doctor</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.todays_schedule.map((appt) => (
                      <tr key={appt.id}>
                        <td>{formatDateTimeInHospitalTz(appt.scheduled_at, data.hospital_timezone)}</td>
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
                          {appt.doctor ? (
                            <Link to={`/doctors/${appt.doctor.id}`}>
                              {appt.doctor.full_name} &middot; {appt.doctor.specialization}
                            </Link>
                          ) : (
                            `Doctor #${appt.doctor_id}`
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
        </>
      ) : null}
    </div>
  );
}
