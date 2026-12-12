import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarPlus } from "lucide-react";

import { apiClient } from "../api/client";
import { AppointmentStatusBadge } from "../components/StatusBadge";
import type { Appointment, AppointmentStatus, Doctor, Patient } from "../types/api";
import { formatDateTimeInHospitalTz } from "../utils/datetime";

export function AppointmentsListPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [dateFilter, setDateFilter] = useState("");
  const [doctorId, setDoctorId] = useState<number | "">("");
  const [patientId, setPatientId] = useState<number | "">("");
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | "">("");

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiClient.listDoctors({ page_size: 100 }),
      apiClient.listPatients({ page_size: 100 }),
    ])
      .then(([d, p]) => {
        setDoctors(d.items);
        setPatients(p.items);
      })
      .catch(() => {
        // Non-blocking filter dropdown load
      });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .listAppointments({
        date: dateFilter || undefined,
        doctor_id: doctorId,
        patient_id: patientId,
        status: statusFilter,
        page,
        page_size: pageSize,
      })
      .then((res) => {
        if (active) {
          setAppointments(res.items);
          setTotal(res.total);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load appointments.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dateFilter, doctorId, patientId, statusFilter, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Appointments</h1>
          <p className="page-subtitle">Schedule, reschedule, complete, or cancel 30-minute visits</p>
        </div>
        <Link to="/appointments/new" className="btn btn-primary">
          <CalendarPlus size={16} aria-hidden="true" />
          Book Appointment
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="field field-inline">
            <label htmlFor="appt-date-filter">Date</label>
            <input
              id="appt-date-filter"
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="field field-inline">
            <label htmlFor="appt-doctor-filter">Doctor</label>
            <select
              id="appt-doctor-filter"
              value={doctorId}
              onChange={(e) => {
                setDoctorId(e.target.value ? Number(e.target.value) : "");
                setPage(1);
              }}
            >
              <option value="">All doctors</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name} ({d.specialization})
                </option>
              ))}
            </select>
          </div>
          <div className="field field-inline">
            <label htmlFor="appt-patient-filter">Patient</label>
            <select
              id="appt-patient-filter"
              value={patientId}
              onChange={(e) => {
                setPatientId(e.target.value ? Number(e.target.value) : "");
                setPage(1);
              }}
            >
              <option value="">All patients</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.patient_number})
                </option>
              ))}
            </select>
          </div>
          <div className="field field-inline">
            <label htmlFor="appt-status-filter">Status</label>
            <select
              id="appt-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as AppointmentStatus | "");
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div>Loading appointments...</div>
        ) : appointments.length === 0 ? (
          <div className="empty-state">No appointments match the selected filters.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Scheduled Time</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => (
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
                      {appt.doctor ? (
                        <Link to={`/doctors/${appt.doctor.id}`}>
                          {appt.doctor.full_name} ({appt.doctor.specialization})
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
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination">
          <span style={{ fontSize: "0.88rem", color: "var(--text-muted)" }}>
            Showing {appointments.length} of {total} appointment(s) &middot; Page {page} of {totalPages}
          </span>
          <div className="btn-group">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
