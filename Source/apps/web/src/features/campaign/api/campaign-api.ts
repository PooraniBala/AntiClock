/**
 * Campaign API client (CAMP-8)
 */
import apiClient from '../../../lib/apiClient';

// ── Types ──────────────────────────────────────────────────────────────────────

export type CampaignType = 'EMAIL' | 'SOCIAL' | 'EVENT' | 'WEBINAR' | 'SMS' | 'CONTENT' | 'PAID';
export type CampaignStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';

export interface Campaign {
  id: string;
  name: string;
  type: CampaignType;
  status: CampaignStatus;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  budget?: number | null;
  createdAt: string;
  updatedAt: string;
  metrics?: CampaignMetric[];
  segments?: AudienceSegment[];
  events?: CampaignEvent[];
}

export interface AudienceSegment {
  id: string;
  name: string;
  criteria: Record<string, unknown>;
  memberCount: number;
  campaignId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignMetric {
  id: string;
  campaignId: string;
  date: string;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  unsubscribed: number;
  conversions: number;
  revenue: number;
  openRate: number;
  clickRate: number;
  conversionRate: number;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignEvent {
  id: string;
  name: string;
  description?: string | null;
  startDate: string;
  endDate?: string | null;
  location?: string | null;
  isVirtual: boolean;
  maxAttendees?: number | null;
  campaignId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ROIData {
  campaignId: string;
  campaignName: string;
  budget: number;
  revenue: number;
  leads: number;
  opportunities: number;
  roi: number;
}

// ── Payload types ──────────────────────────────────────────────────────────────

export interface CampaignCreatePayload {
  name: string;
  type?: CampaignType;
  status?: CampaignStatus;
  description?: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
}

export interface CampaignUpdatePayload {
  name?: string;
  type?: CampaignType;
  status?: CampaignStatus;
  description?: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
}

export interface SegmentCreatePayload {
  name: string;
  criteria?: Record<string, unknown>;
  memberCount?: number;
}

export interface MetricIngestPayload {
  campaignId: string;
  sent?: number;
  delivered?: number;
  opened?: number;
  clicked?: number;
  bounced?: number;
  unsubscribed?: number;
  conversions?: number;
  revenue?: number;
}

export interface ListParams {
  status?: string;
  type?: string;
  skip?: number;
  take?: number;
}

// ── API functions ──────────────────────────────────────────────────────────────

export async function fetchCampaigns(params?: ListParams): Promise<Campaign[]> {
  const res = await apiClient.get('/api/v1/campaigns', { params });
  return (res.data.data as Campaign[]) ?? [];
}

export async function fetchCampaign(id: string): Promise<Campaign> {
  const res = await apiClient.get(`/api/v1/campaigns/${id}`);
  return res.data.data as Campaign;
}

export async function createCampaign(payload: CampaignCreatePayload): Promise<Campaign> {
  const res = await apiClient.post('/api/v1/campaigns', payload);
  return res.data.data as Campaign;
}

export async function updateCampaign(id: string, payload: CampaignUpdatePayload): Promise<Campaign> {
  const res = await apiClient.patch(`/api/v1/campaigns/${id}`, payload);
  return res.data.data as Campaign;
}

export async function deleteCampaign(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/campaigns/${id}`);
}

export async function fetchSegments(campaignId: string): Promise<AudienceSegment[]> {
  const res = await apiClient.get(`/api/v1/campaigns/${campaignId}/segments`);
  return (res.data.data as AudienceSegment[]) ?? [];
}

export async function createSegment(campaignId: string, payload: SegmentCreatePayload): Promise<AudienceSegment> {
  const res = await apiClient.post(`/api/v1/campaigns/${campaignId}/segments`, payload);
  return res.data.data as AudienceSegment;
}

export async function fetchCampaignMetrics(campaignId: string): Promise<Record<string, number>> {
  const res = await apiClient.get(`/api/v1/campaigns/${campaignId}/metrics`);
  return res.data.data as Record<string, number>;
}

export async function ingestMetric(payload: MetricIngestPayload): Promise<CampaignMetric> {
  const res = await apiClient.post('/api/v1/campaigns/metrics', payload);
  return res.data.data as CampaignMetric;
}

export async function fetchROI(campaignId: string): Promise<ROIData> {
  const res = await apiClient.get(`/api/v1/campaigns/${campaignId}/roi`);
  return res.data.data as ROIData;
}

export async function fetchEvents(campaignId?: string): Promise<CampaignEvent[]> {
  const res = await apiClient.get('/api/v1/campaigns/events', { params: campaignId ? { campaign_id: campaignId } : {} });
  return (res.data.data as CampaignEvent[]) ?? [];
}
