import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('crm_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) window.location.href = '/login';
    return Promise.reject(err);
  }
);

export interface LeadSummary {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  company_name: string;
  lead_source: string;
  qualification_stage: string;
  lead_score: number;
  assigned_to: { id: string; name: string } | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface LeadDetail extends LeadSummary {
  phone: string | null;
  job_title: string | null;
  utm_params: Record<string, string> | null;
  bant: { budget: string | null; authority: string | null; need: string | null; timeline: string | null };
  converted: boolean;
  converted_account_id: string | null;
  converted_contact_id: string | null;
  converted_opportunity_id: string | null;
}

export interface PaginatedLeads {
  data: LeadSummary[];
  meta: { page: number; limit: number; total: number; total_pages: number };
}

export const leadsApi = {
  list: (params?: Record<string, string | number>) =>
    api.get<PaginatedLeads>('/leads', { params }).then((r) => r.data),

  get: (id: string) => api.get<LeadDetail>(`/leads/${id}`).then((r) => r.data),

  create: (data: Record<string, unknown>) =>
    api.post<{ id: string; lead_score: number; qualification_stage: string; assigned_to: string | null }>('/leads', data).then((r) => r.data),

  update: (id: string, data: Record<string, unknown>) =>
    api.patch<LeadDetail>(`/leads/${id}`, data).then((r) => r.data),

  convert: (id: string, data: Record<string, unknown>) =>
    api.post(`/leads/${id}/convert`, data).then((r) => r.data),

  merge: (sourceId: string, targetId: string) =>
    api.post(`/leads/${sourceId}/merge`, { target_lead_id: targetId }).then((r) => r.data),

  activities: (id: string) =>
    api.get(`/leads/${id}/activities`).then((r) => r.data),

  kanban: (params?: Record<string, string | number>) =>
    api.get('/leads/kanban', { params }).then((r) => r.data),

  import: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/leads/import', form, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  },

  importStatus: (jobId: string) => api.get(`/leads/import/${jobId}/status`).then((r) => r.data),
};
