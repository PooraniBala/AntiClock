/**
 * Lead API functions — thin wrappers over apiClient (LEAD-10).
 * Base URL: /api → Vite proxy strips prefix → backend /api/v1/leads
 */
import apiClient from '../../../lib/apiClient';

export interface Lead {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  company: string | null;
  job_title: string | null;
  source: string;
  status: string;
  qualification_stage: string;
  score: number;
  estimated_value: string | null;
  notes: string | null;
  owner_id: string | null;
  team_id: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  converted_at: string | null;
  disqualified_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadListMeta {
  total: number;
  page: number;
  page_size: number;
}

export interface LeadsListResult {
  items: Lead[];
  meta: LeadListMeta;
}

export interface LeadCreatePayload {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  company?: string;
  job_title?: string;
  source?: string;
  status?: string;
  estimated_value?: string;
  notes?: string;
  owner_id?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
}

export interface LeadUpdatePayload extends Partial<LeadCreatePayload> {
  disqualified_reason?: string;
}

export interface QualifyPayload {
  stage: string;
  bant_budget?: string;
  bant_authority?: string;
  bant_need?: string;
  bant_timeline?: string;
  notes?: string;
}

export interface ConvertLeadPayload {
  account_name?: string;
  opportunity_name?: string;
  estimated_value?: string;
}

export interface ConvertLeadResult {
  lead_id: string;
  contact_id: string;
  account_id: string;
  opportunity_id: string;
}

export interface ScoreBreakdownRule {
  rule: string;
  field: string;
  matched: boolean;
  points: number;
}

export interface ScoreBreakdown {
  total: number;
  rules: ScoreBreakdownRule[];
}

export interface LeadFilters {
  page?: number;
  page_size?: number;
  status?: string;
  source?: string;
  owner_id?: string;
  search?: string;
}

// ── API functions ────────────────────────────────────────────────────────────

export async function fetchLeads(filters: LeadFilters = {}): Promise<LeadsListResult> {
  const params = new URLSearchParams();
  if (filters.page) params.set('page', String(filters.page));
  if (filters.page_size) params.set('page_size', String(filters.page_size));
  if (filters.status) params.set('status', filters.status);
  if (filters.source) params.set('source', filters.source);
  if (filters.owner_id) params.set('owner_id', filters.owner_id);
  if (filters.search) params.set('search', filters.search);

  const res = await apiClient.get<Lead[]>(`/v1/leads?${params.toString()}`);
  return {
    items: res.data as unknown as Lead[],
    meta: (res as unknown as { meta: LeadListMeta }).meta ?? { total: 0, page: 1, page_size: 20 },
  };
}

export async function fetchLead(id: string): Promise<Lead> {
  const res = await apiClient.get<Lead>(`/v1/leads/${id}`);
  return res.data as unknown as Lead;
}

export async function createLead(payload: LeadCreatePayload): Promise<Lead> {
  const res = await apiClient.post<Lead>('/v1/leads', payload);
  return res.data as unknown as Lead;
}

export async function updateLead(id: string, payload: LeadUpdatePayload): Promise<Lead> {
  const res = await apiClient.patch<Lead>(`/v1/leads/${id}`, payload);
  return res.data as unknown as Lead;
}

export async function deleteLead(id: string): Promise<void> {
  await apiClient.delete(`/v1/leads/${id}`);
}

export async function fetchLeadDuplicates(id: string): Promise<Lead[]> {
  const res = await apiClient.get<Lead[]>(`/v1/leads/${id}/duplicates`);
  return res.data as unknown as Lead[];
}

export async function qualifyLead(id: string, payload: QualifyPayload): Promise<Lead> {
  const res = await apiClient.post<Lead>(`/v1/leads/${id}/qualify`, payload);
  return res.data as unknown as Lead;
}

export async function convertLead(id: string, payload: ConvertLeadPayload): Promise<ConvertLeadResult> {
  const res = await apiClient.post<ConvertLeadResult>(`/v1/leads/${id}/convert`, payload);
  return res.data as unknown as ConvertLeadResult;
}

export async function fetchLeadScore(id: string): Promise<ScoreBreakdown> {
  const res = await apiClient.get<ScoreBreakdown>(`/v1/leads/${id}/score`);
  return res.data as unknown as ScoreBreakdown;
}

export async function fetchLeadStats(): Promise<Array<{ status: string; count: number }>> {
  const res = await apiClient.get<Array<{ status: string; count: number }>>('/v1/leads/stats');
  return res.data as unknown as Array<{ status: string; count: number }>;
}
