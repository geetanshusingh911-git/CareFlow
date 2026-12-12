import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";

import { apiClient } from "../api/client";
import { ArchiveStatusBadge } from "../components/StatusBadge";
import type { Doctor } from "../types/api";

export function DoctorsListPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [search, setSearch] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "archived">("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .listDoctors({
        search: search || undefined,
        specialization: specialization || undefined,
        is_archived: statusFilter === "" ? undefined : statusFilter === "archived",
        page,
        page_size: pageSize,
      })
      .then((res) => {
        if (active) {
          setDoctors(res.items);
          setTotal(res.total);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load doctors.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, specialization, statusFilter, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Doctors</h1>
          <p className="page-subtitle">Manage physicians, specializations, and schedules</p>
        </div>
        <Link to="/doctors/new" className="btn btn-primary">
          <Plus size={16} aria-hidden="true" />
          Add Doctor
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="field field-inline" style={{ flex: 1, minWidth: 200 }}>
            <label htmlFor="doctor-search">Search</label>
            <input
              id="doctor-search"
              type="search"
              placeholder="Name, DOC number, or email"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="field field-inline">
            <label htmlFor="doctor-spec-filter">Specialization</label>
            <input
              id="doctor-spec-filter"
              type="text"
              placeholder="e.g. Cardiology"
              value={specialization}
              onChange={(e) => {
                setSpecialization(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="field field-inline">
            <label htmlFor="doctor-status-filter">Status</label>
            <select
              id="doctor-status-filter"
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
          <div>Loading doctors...</div>
        ) : doctors.length === 0 ? (
          <div className="empty-state">No doctors match your filter criteria.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Doctor No.</th>
                  <th>Full Name</th>
                  <th>Specialization</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((d) => (
                  <tr key={d.id}>
                    <td>{d.doctor_number}</td>
                    <td>
                      <Link to={`/doctors/${d.id}`}>{d.full_name}</Link>
                    </td>
                    <td>{d.specialization}</td>
                    <td>{d.phone ?? "—"}</td>
                    <td>
                      <ArchiveStatusBadge isArchived={d.is_archived} />
                    </td>
                    <td>
                      <div className="btn-group">
                        <Link to={`/doctors/${d.id}`} className="btn btn-secondary btn-sm">
                          View
                        </Link>
                        <Link to={`/doctors/${d.id}/edit`} className="btn btn-secondary btn-sm">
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
            Showing {doctors.length} of {total} doctor(s) &middot; Page {page} of {totalPages}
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
