/**
 * SLA Management — API client (SLA-7)
 */
import apiClient from '../../../lib/apiClient';

export interface SLAPolicy {
  id: string;
  name: string;
  priority: string;
  accountTier: string | null;
  firstResponseHours: number;
  resolutionHours: number;
  businessHoursOnly: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SLATracker {
  id: string;
  ticketId: string;
  slaPolicyId: string | null;
  firstResponseDue: string | null;
  resolutionDue: string | null;
  firstResponseMet: boolean | null;
  resolutionMet: boolean | null;
  status: 'PENDING' | 'MET' | 'BREACHED';
  breachedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SLAComplianceEntry {
  priority: string;
  accountTier: string | null;
  total: number;
  met: number;
  breached: number;
  pending: number;
  complianceRate: number;
}

export interface SLAComplianceReport {
  entries: SLAComplianceEntry[];
  totalTickets: number;
  totalMet: number;
  totalBreached: number;
  overallComplianceRate: number;
}

export interface CreateSLAPolicyPayload {
  name: string;
  priority: string;
  accountTier?: string | null;
  firstResponseHours: number;
  resolutionHours: number;
  businessHoursOnly?: boolean;
  isActive?: boolean;
}

export interface UpdateSLAPolicyPayload {
  name?: string;
  firstResponseHours?: number;
  resolutionHours?: number;
  businessHoursOnly?: boolean;
  isActive?: boolean;
}

export async function fetchSlaPolicies(activeOnly = false): Promise<{ policies: SLAPolicy[]; total: number }> {
  const resp = await apiClient.get<{ policies: SLAPolicy[]; total: number }>(
    `/v1/sla/policies?active_only=${activeOnly}`
  );
  const raw = resp.data as unknown as SLAPolicy[];
  return { policies: Array.isArray(raw) ? raw : [], total: Array.isArray(raw) ? raw.length : 0 };
}

export async function fetchSlaPolicy(id: string): Promise<SLAPolicy> {
  const resp = await apiClient.get<SLAPolicy>(`/v1/sla/policies/${id}`);
  return resp.data as unknown as SLAPolicy;
}

export async function createSlaPolicy(payload: CreateSLAPolicyPayload): Promise<SLAPolicy> {
  const resp = await apiClient.post<SLAPolicy>('/v1/sla/policies', payload);
  return resp.data as unknown as SLAPolicy;
}

export async function updateSlaPolicy(id: string, payload: UpdateSLAPolicyPayload): Promise<SLAPolicy> {
  const resp = await apiClient.patch<SLAPolicy>(`/v1/sla/policies/${id}`, payload);
  return resp.data as unknown as SLAPolicy;
}

export async function deleteSlaPolicy(id: string): Promise<void> {
  await apiClient.delete(`/v1/sla/policies/${id}`);
}

export async function fetchTrackerForTicket(ticketId: string): Promise<SLATracker | null> {
  const resp = await apiClient.get<SLATracker>(`/v1/sla/trackers/ticket/${ticketId}`);
  return (resp.data as unknown as SLATracker) ?? null;
}

export async function fetchSlaCompliance(): Promise<SLAComplianceReport> {
  const resp = await apiClient.get<SLAComplianceReport>('/v1/sla/compliance');
  return resp.data as unknown as SLAComplianceReport;
}

export async function runEscalationScan(thresholdMinutes = 60): Promise<unknown[]> {
  const resp = await apiClient.post<unknown[]>(
    `/v1/sla/escalation/scan?threshold_minutes=${thresholdMinutes}`
  );
  return resp.data as unknown as unknown[];
}
