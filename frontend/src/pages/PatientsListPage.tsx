import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UserPlus } from "lucide-react";

import { apiClient } from "../api/client";
import { ArchiveStatusBadge } from "../components/StatusBadge";
import type { Patient } from "../types/api";
import { formatDateOnly } from "../utils/datetime";

export function PatientsListPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "archived">("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .listPatients({
        search: search || undefined,
        is_archived: statusFilter === "" ? undefined : statusFilter === "archived",
        page,
        page_size: pageSize,
      })
      .then((res) => {
        if (active) {
          setPatients(res.items);
          setTotal(res.total);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load patients.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, statusFilter, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Patients</h1>
          <p className="page-subtitle">Manage registered patients and clinical histories</p>
        </div>
        <Link to="/patients/new" className="btn btn-primary">
          <UserPlus size={16} aria-hidden="true" />
          Register Patient
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="field field-inline" style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="patient-search">Search</label>
            <input
              id="patient-search"
              type="search"
              placeholder="Name, PAT number, phone, or email"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="field field-inline">
            <label htmlFor="patient-status-filter">Status</label>
            <select
              id="patient-status-filter"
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
          <div>Loading patients...</div>
        ) : patients.length === 0 ? (
          <div className="empty-state">No patients match your search criteria.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Patient No.</th>
                  <th>Full Name</th>
                  <th>Date of Birth</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p.id}>
                    <td>{p.patient_number}</td>
                    <td>
                      <Link to={`/patients/${p.id}`}>{p.full_name}</Link>
                    </td>
                    <td>{formatDateOnly(p.date_of_birth)}</td>
                    <td>{p.phone}</td>
                    <td>
                      <ArchiveStatusBadge isArchived={p.is_archived} />
                    </td>
                    <td>
                      <div className="btn-group">
                        <Link to={`/patients/${p.id}`} className="btn btn-secondary btn-sm">
                          View
                        </Link>
                        <Link to={`/patients/${p.id}/edit`} className="btn btn-secondary btn-sm">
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
            Showing {patients.length} of {total} patient(s) &middot; Page {page} of {totalPages}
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
