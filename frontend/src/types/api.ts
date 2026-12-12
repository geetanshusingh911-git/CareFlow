export type AppointmentStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";

export interface ApiErrorPayload {
  code: string;
  message: string;
  field_errors?: Record<string, string> | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface Patient {
  id: number;
  patient_number: string;
  full_name: string;
  date_of_birth: string;
  phone: string;
  email: string | null;
  address: string | null;
  is_archived: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PatientPayload {
  full_name: string;
  date_of_birth: string;
  phone: string;
  email?: string | null;
  address?: string | null;
}

export interface Doctor {
  id: number;
  doctor_number: string;
  full_name: string;
  specialization: string;
  phone: string | null;
  email: string | null;
  is_archived: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DoctorPayload {
  full_name: string;
  specialization: string;
  phone?: string | null;
  email?: string | null;
}

export interface PatientSummary {
  id: number;
  patient_number: string;
  full_name: string;
  is_archived: boolean;
}

export interface DoctorSummary {
  id: number;
  doctor_number: string;
  full_name: string;
  specialization: string;
  is_archived: boolean;
}

export interface Appointment {
  id: number;
  patient_id: number;
  doctor_id: number;
  scheduled_at: string;
  reason: string | null;
  status: AppointmentStatus;
  cancelled_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  patient: PatientSummary | null;
  doctor: DoctorSummary | null;
  has_medical_record: boolean;
}

export interface AppointmentCreatePayload {
  patient_id: number;
  doctor_id: number;
  scheduled_at: string;
  reason?: string | null;
}

export interface AppointmentUpdatePayload {
  scheduled_at?: string;
  reason?: string | null;
  status?: AppointmentStatus;
}

export interface MedicalRecord {
  id: number;
  appointment_id: number;
  patient_id: number;
  doctor_id: number;
  diagnosis: string;
  symptoms: string | null;
  treatment_notes: string | null;
  follow_up_date: string | null;
  is_archived: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  visit_date: string | null;
  patient_name: string | null;
  patient_number: string | null;
  doctor_name: string | null;
  doctor_specialization: string | null;
}

export interface MedicalRecordCreatePayload {
  appointment_id: number;
  diagnosis: string;
  symptoms?: string | null;
  treatment_notes?: string | null;
  follow_up_date?: string | null;
}

export interface MedicalRecordUpdatePayload {
  diagnosis?: string;
  symptoms?: string | null;
  treatment_notes?: string | null;
  follow_up_date?: string | null;
}

export interface DashboardSummary {
  hospital_timezone: string;
  today_date: string;
  active_patients_count: number;
  active_doctors_count: number;
  todays_appointments_count: number;
  todays_schedule: Appointment[];
}
