import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FilePlus2 } from "lucide-react";

import { apiClient } from "../api/client";
import { ArchiveStatusBadge } from "../components/StatusBadge";
import type { MedicalRecord, Patient } from "../types/api";
import { formatDateOnly, formatDateTimeInHospitalTz } from "../utils/datetime";

export function MedicalRecordsListPage() {
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [patientId, setPatientId] = useState<number | "">("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "archived">("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .listPatients({ page_size: 100 })
      .then((res) => setPatients(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .listMedicalRecords({
        patient_id: patientId,
        is_archived: statusFilter === "" ? undefined : statusFilter === "archived",
        page,
        page_size: pageSize,
      })
      .then((res) => {
        if (active) {
          setRecords(res.items);
          setTotal(res.total);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load medical records.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [patientId, statusFilter, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Medical Records</h1>
          <p className="page-subtitle">Clinical visit records ordered by visit date</p>
        </div>
        <Link to="/medical-records/new" className="btn btn-primary">
          <FilePlus2 size={16} aria-hidden="true" />
          New Medical Record
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="field field-inline" style={{ minWidth: 220 }}>
            <label htmlFor="mr-patient-filter">Patient</label>
            <select
              id="mr-patient-filter"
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
            <label htmlFor="mr-status-filter">Status</label>
            <select
              id="mr-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | "active" | "archived");
                setPage(1);
              }}
            >
              <option value="active">Active only</option>
              <option value="archived">Archived only</option>
              <option value="">All statuses</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div>Loading medical records...</div>
        ) : records.length === 0 ? (
          <div className="empty-state">No medical records match your filter.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Visit Date</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Diagnosis</th>
                  <th>Follow-up</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr key={rec.id}>
                    <td>{rec.visit_date ? formatDateTimeInHospitalTz(rec.visit_date) : "—"}</td>
                    <td>
                      <Link to={`/patients/${rec.patient_id}`}>
                        {rec.patient_name ?? `Patient #${rec.patient_id}`}
                      </Link>
                    </td>
                    <td>{rec.doctor_name ?? `Doctor #${rec.doctor_id}`}</td>
                    <td>{rec.diagnosis}</td>
                    <td>{rec.follow_up_date ? formatDateOnly(rec.follow_up_date) : "—"}</td>
                    <td>
                      <ArchiveStatusBadge isArchived={rec.is_archived} />
                    </td>
                    <td>
                      <div className="btn-group">
                        <Link to={`/medical-records/${rec.id}`} className="btn btn-secondary btn-sm">
                          View
                        </Link>
                        <Link
                          to={`/medical-records/${rec.id}/edit`}
                          className="btn btn-secondary btn-sm"
                        >
                          Edit
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination">
          <span style={{ fontSize: "0.88rem", color: "var(--text-muted)" }}>
            Showing {records.length} of {total} record(s) &middot; Page {page} of {totalPages}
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
