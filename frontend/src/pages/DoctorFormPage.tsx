import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError, apiClient } from "../api/client";

export function DoctorFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    apiClient
      .getDoctor(Number(id))
      .then((d) => {
        if (!active) return;
        setFullName(d.full_name);
        setSpecialization(d.specialization);
        setPhone(d.phone ?? "");
        setEmail(d.email ?? "");
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load doctor.");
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
      specialization,
      phone: phone.trim() ? phone.trim() : null,
      email: email.trim() ? email.trim() : null,
    };

    try {
      const saved = isEdit
        ? await apiClient.updateDoctor(Number(id), payload)
        : await apiClient.createDoctor(payload);
      navigate(`/doctors/${saved.id}`, {
        state: { flash: isEdit ? "Doctor updated successfully." : "Doctor added successfully." },
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError("Failed to save doctor.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isEdit ? "Edit Doctor" : "Add Doctor"}</h1>
          <p className="page-subtitle">
            {isEdit ? "Update physician profile" : "Register a physician for appointment scheduling"}
          </p>
        </div>
        <Link to={isEdit ? `/doctors/${id}` : "/doctors"} className="btn btn-secondary">
          Back
        </Link>
      </div>

      <div className="card">
        {loading ? (
          <div>Loading doctor form...</div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <div className="form-grid">
              <div className="field">
                <label htmlFor="doctor-full-name">Full Name *</label>
                <input
                  id="doctor-full-name"
                  type="text"
                  required
                  placeholder="Dr. Meera Nair"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                {fieldErrors.full_name && <span className="field-error">{fieldErrors.full_name}</span>}
              </div>

              <div className="field">
                <label htmlFor="doctor-specialization">Specialization *</label>
                <input
                  id="doctor-specialization"
                  type="text"
                  required
                  placeholder="General Medicine"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                />
                {fieldErrors.specialization && (
                  <span className="field-error">{fieldErrors.specialization}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="doctor-phone">Phone (optional)</label>
                <input
                  id="doctor-phone"
                  type="tel"
                  placeholder="+91-9845098450"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                {fieldErrors.phone && <span className="field-error">{fieldErrors.phone}</span>}
              </div>

              <div className="field">
                <label htmlFor="doctor-email">Email (optional)</label>
                <input
                  id="doctor-email"
                  type="email"
                  placeholder="doctor@example.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
              </div>
            </div>

            <div className="btn-group">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Saving..." : isEdit ? "Save Changes" : "Add Doctor"}
              </button>
              <Link to={isEdit ? `/doctors/${id}` : "/doctors"} className="btn btn-secondary">
                Cancel
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
