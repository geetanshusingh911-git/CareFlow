import type {
  ApiErrorPayload,
  Appointment,
  AppointmentCreatePayload,
  AppointmentStatus,
  AppointmentUpdatePayload,
  DashboardSummary,
  Doctor,
  DoctorPayload,
  MedicalRecord,
  MedicalRecordCreatePayload,
  MedicalRecordUpdatePayload,
  PaginatedResponse,
  Patient,
  PatientPayload,
} from "../types/api";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "/api/v1";

export class ApiError extends Error {
  status: number;
  code: string;
  fieldErrors: Record<string, string>;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiError";
    this.status = status;
    this.code = payload.code;
    this.fieldErrors = payload.field_errors ?? {};
  }
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const errPayload: ApiErrorPayload =
      data && typeof data === "object" && "message" in data
        ? (data as ApiErrorPayload)
        : { code: "HTTP_ERROR", message: `Request failed with status ${res.status}` };
    throw new ApiError(res.status, errPayload);
  }
  return data as T;
}

export const apiClient = {
  getDashboard: () => request<DashboardSummary>("/dashboard"),

  // Patients
  listPatients: (params?: { search?: string; is_archived?: boolean | ""; page?: number; page_size?: number }) =>
    request<PaginatedResponse<Patient>>(
      `/patients${buildQuery({
        search: params?.search,
        is_archived: params?.is_archived === "" ? undefined : params?.is_archived,
        page: params?.page ?? 1,
        page_size: params?.page_size ?? 20,
      })}`,
    ),
  getPatient: (id: number) => request<Patient>(`/patients/${id}`),
  createPatient: (payload: PatientPayload) =>
    request<Patient>("/patients", { method: "POST", body: JSON.stringify(payload) }),
  updatePatient: (id: number, payload: Partial<PatientPayload>) =>
    request<Patient>(`/patients/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  archivePatient: (id: number) => request<void>(`/patients/${id}`, { method: "DELETE" }),

  // Doctors
  listDoctors: (params?: {
    search?: string;
    specialization?: string;
    is_archived?: boolean | "";
    page?: number;
    page_size?: number;
  }) =>
    request<PaginatedResponse<Doctor>>(
      `/doctors${buildQuery({
        search: params?.search,
        specialization: params?.specialization,
        is_archived: params?.is_archived === "" ? undefined : params?.is_archived,
        page: params?.page ?? 1,
        page_size: params?.page_size ?? 20,
      })}`,
    ),
  getDoctor: (id: number) => request<Doctor>(`/doctors/${id}`),
  createDoctor: (payload: DoctorPayload) =>
    request<Doctor>("/doctors", { method: "POST", body: JSON.stringify(payload) }),
  updateDoctor: (id: number, payload: Partial<DoctorPayload>) =>
    request<Doctor>(`/doctors/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  archiveDoctor: (id: number) => request<void>(`/doctors/${id}`, { method: "DELETE" }),

  // Appointments
  listAppointments: (params?: {
    date?: string;
    doctor_id?: number | "";
    patient_id?: number | "";
    status?: AppointmentStatus | "";
    page?: number;
    page_size?: number;
  }) =>
    request<PaginatedResponse<Appointment>>(
      `/appointments${buildQuery({
        date: params?.date,
        doctor_id: params?.doctor_id,
        patient_id: params?.patient_id,
        status: params?.status,
        page: params?.page ?? 1,
        page_size: params?.page_size ?? 20,
      })}`,
    ),
  getAppointment: (id: number) => request<Appointment>(`/appointments/${id}`),
  createAppointment: (payload: AppointmentCreatePayload) =>
    request<Appointment>("/appointments", { method: "POST", body: JSON.stringify(payload) }),
  updateAppointment: (id: number, payload: AppointmentUpdatePayload) =>
    request<Appointment>(`/appointments/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  cancelAppointment: (id: number) => request<void>(`/appointments/${id}`, { method: "DELETE" }),

  // Medical Records
  listMedicalRecords: (params?: {
    patient_id?: number | "";
    doctor_id?: number | "";
    appointment_id?: number | "";
    is_archived?: boolean | "";
    page?: number;
    page_size?: number;
  }) =>
    request<PaginatedResponse<MedicalRecord>>(
      `/medical-records${buildQuery({
        patient_id: params?.patient_id,
        doctor_id: params?.doctor_id,
        appointment_id: params?.appointment_id,
        is_archived: params?.is_archived === "" ? undefined : params?.is_archived,
        page: params?.page ?? 1,
        page_size: params?.page_size ?? 20,
      })}`,
    ),
  getMedicalRecord: (id: number) => request<MedicalRecord>(`/medical-records/${id}`),
  createMedicalRecord: (payload: MedicalRecordCreatePayload) =>
    request<MedicalRecord>("/medical-records", { method: "POST", body: JSON.stringify(payload) }),
  updateMedicalRecord: (id: number, payload: MedicalRecordUpdatePayload) =>
    request<MedicalRecord>(`/medical-records/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  archiveMedicalRecord: (id: number) => request<void>(`/medical-records/${id}`, { method: "DELETE" }),
};
