import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError, apiClient } from "../api/client";

export function PatientFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");

  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    apiClient
      .getPatient(Number(id))
      .then((p) => {
        if (!active) return;
        setFullName(p.full_name);
        setDateOfBirth(p.date_of_birth);
        setPhone(p.phone);
        setEmail(p.email ?? "");
        setAddress(p.address ?? "");
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load patient.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    const payload = {
      full_name: fullName,
      date_of_birth: dateOfBirth,
      phone,
      email: email.trim() ? email.trim() : null,
      address: address.trim() ? address.trim() : null,
    };

    try {
      const saved = isEdit
        ? await apiClient.updatePatient(Number(id), payload)
        : await apiClient.createPatient(payload);
      navigate(`/patients/${saved.id}`, {
        state: { flash: isEdit ? "Patient updated successfully." : "Patient registered successfully." },
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError("Failed to save patient.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isEdit ? "Edit Patient" : "Register Patient"}</h1>
          <p className="page-subtitle">
            {isEdit ? "Update patient demographic details" : "Create a new patient record with a unique ID"}
          </p>
        </div>
        <Link to={isEdit ? `/patients/${id}` : "/patients"} className="btn btn-secondary">
          Back
        </Link>
      </div>

      <div className="card">
        {loading ? (
          <div>Loading patient form...</div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <div className="form-grid">
              <div className="field">
                <label htmlFor="patient-full-name">Full Name *</label>
                <input
                  id="patient-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                {fieldErrors.full_name && <span className="field-error">{fieldErrors.full_name}</span>}
              </div>

              <div className="field">
                <label htmlFor="patient-dob">Date of Birth *</label>
                <input
                  id="patient-dob"
                  type="date"
                  required
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                />
                {fieldErrors.date_of_birth && (
                  <span className="field-error">{fieldErrors.date_of_birth}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="patient-phone">Phone *</label>
                <input
                  id="patient-phone"
                  type="tel"
                  required
                  placeholder="+91-9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                {fieldErrors.phone && <span className="field-error">{fieldErrors.phone}</span>}
              </div>

              <div className="field">
                <label htmlFor="patient-email">Email (optional)</label>
                <input
                  id="patient-email"
                  type="email"
                  placeholder="name@example.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
              </div>
            </div>

            <div className="field">
              <label htmlFor="patient-address">Address (optional)</label>
              <textarea
                id="patient-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              {fieldErrors.address && <span className="field-error">{fieldErrors.address}</span>}
            </div>

            <div className="btn-group">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Saving..." : isEdit ? "Save Changes" : "Register Patient"}
              </button>
              <Link to={isEdit ? `/patients/${id}` : "/patients"} className="btn btn-secondary">
                Cancel
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
