/**
 * dbApi.ts
 * ========
 * Typed API calls for the NeuroSense database backend.
 * All endpoints talk to http://localhost:8000/api/v1/
 */

import axios from 'axios';

// In production, set VITE_API_BASE_URL in .env.production to your EC2 public URL.
// With Nginx reverse-proxy, you can also use a relative path like '/api/v1'.
export const BASE: string = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export interface DoctorOut {
  id: string;
  name: string;
  email: string;
  specialization: string;
  role: string;
  created_at: string;
  profile_photo_path?: string | null;
}

export interface PatientPayload {
  name: string;
  age: number;
  gender: string;
  dob?: string;
  contact?: string;
  email?: string;
  doctor_id?: string;
}

export interface PatientRow {
  id: string;
  name: string;
  age: number;
  gender: string;
  dob: string;
  contact: string;
  email: string;
  registered_at: string;
  doctor_id: string | null;
}

export interface ResultPayload {
  patient_id?: string;
  doctor_id?: string;
  type: 'alzheimers' | 'genotype';
  elapsed_ms?: number;
  result_json: Record<string, unknown>;
  media_file_path?: string;
}

export interface ResultRow {
  id: string;
  patient_id: string | null;
  doctor_id: string | null;
  doctor_name: string | null;
  patient_name: string | null;
  type: 'alzheimers' | 'genotype';
  timestamp: string;
  elapsed_ms: number;
  result_json: Record<string, unknown>;
  media_file_path?: string | null;
}

// ── Auth ─────────────────────────────────────────────────────────────────────
export const DB = {
  auth: {
    login: (email: string, password: string) =>
      axios.post<DoctorOut>(`${BASE}/auth/login`, { email, password }),

    register: (payload: {
      name: string; email: string; password: string;
      specialization?: string; role?: string;
    }) => axios.post<DoctorOut>(`${BASE}/auth/register`, payload),
    
    verifyOtp: (email: string, otp: string) =>
      axios.post<DoctorOut>(`${BASE}/auth/verify-otp`, { email, otp }),
      
    resendOtp: (email: string) =>
      axios.post<{msg: string}>(`${BASE}/auth/resend-otp`, { email }),

    listDoctors: () =>
      axios.get<DoctorOut[]>(`${BASE}/auth/doctors`),

    updatePassword: (doctorId: string, newPassword: string) =>
      axios.patch<{status: string, message: string}>(`${BASE}/auth/doctors/${doctorId}/password`, { new_password: newPassword }),
      
    uploadPhoto: (doctorId: string, file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return axios.post<DoctorOut>(`${BASE}/auth/doctors/${doctorId}/photo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    },

    updateProfile: (doctorId: string, name: string, specialization: string) =>
      axios.patch<DoctorOut>(`${BASE}/auth/doctors/${doctorId}/profile`, { name, specialization }),

    requestDelete: (email: string) =>
      axios.post<{msg: string}>(`${BASE}/auth/request-delete`, null, { params: { email } }),

    confirmDelete: (email: string, otp: string) =>
      axios.delete<{msg: string}>(`${BASE}/auth/confirm-delete`, { data: { email, otp } }),

    forgotPassword: (email: string) =>
      axios.post<{msg: string}>(`${BASE}/auth/forgot-password`, null, { params: { email } }),

    resetPassword: (payload: { email: string; otp: string; new_password: string }) =>
      axios.post<{msg: string}>(`${BASE}/auth/reset-password`, payload),
  },

  // ── Patients ───────────────────────────────────────────────────────────────
  patients: {
    create: (p: PatientPayload) =>
      axios.post<PatientRow>(`${BASE}/db/patients`, p),

    list: (doctorId?: string) =>
      axios.get<PatientRow[]>(`${BASE}/db/patients`, {
        params: doctorId ? { doctor_id: doctorId } : undefined,
      }),

    get: (id: string) =>
      axios.get<PatientRow>(`${BASE}/db/patients/${id}`),

    delete: (id: string) =>
      axios.delete(`${BASE}/db/patients/${id}`),
  },

  // ── Results ────────────────────────────────────────────────────────────────
  results: {
    save: (r: ResultPayload) =>
      axios.post<ResultRow>(`${BASE}/db/results`, r),

    list: (params?: { patient_id?: string; doctor_id?: string; limit?: number }) =>
      axios.get<ResultRow[]>(`${BASE}/db/results`, { params }),

    get: (id: string) =>
      axios.get<ResultRow>(`${BASE}/db/results/${id}`),

    updateNotes: (id: string, notes: string) =>
      axios.patch<ResultRow>(`${BASE}/db/results/${id}/notes`, { notes }),

    delete: (id: string) =>
      axios.delete(`${BASE}/db/results/${id}`),

    emailReport: (payload: { email: string; patient_name: string; result_type: string; pdf_base64: string }) =>
      axios.post<{ status: string; message: string }>(`${BASE}/email/report`, payload),
  },
};

