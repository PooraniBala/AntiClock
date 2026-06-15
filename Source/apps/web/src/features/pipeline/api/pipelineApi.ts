/**
 * Pipeline API calls (PIPE-10)
 * baseURL is '/api' — Vite proxy strips /api, backend receives /api/v1/...
 */
import apiClient from '../../../lib/apiClient';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface ColorMeta {
  value_bucket: 'low' | 'medium' | 'high';
  age_bucket: 'fresh' | 'aging' | 'stale';
  priority_color: 'green' | 'yellow' | 'orange' | 'red';
}

export interface Stage {
  id: string;
  name: string;
  order: number;
  probability: number;
  color: string | null;
  isActive: boolean;
  pipelineId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Pipeline {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  stages?: Stage[];
}

export interface StageHistory {
  id: string;
  opportunityId: string;
  stageId: string;
  fromStageId: string | null;
  enteredAt: string;
  exitedAt: string | null;
}

export interface Opportunity {
  id: string;
  title: string;
  value: number;
  currency: string;
  probability: number;
  closeDate: string | null;
  serviceType: string | null;
  status: 'OPEN' | 'WON' | 'LOST' | 'ON_HOLD';
  description: string | null;
  lostReason: string | null;
  pipelineId: string | null;
  stageId: string | null;
  accountId: string | null;
  contactId: string | null;
  createdAt: string;
  updatedAt: string;
  colorMeta: ColorMeta;
  stageHistory?: StageHistory[];
}

export interface OpportunityListResult {
  items: Opportunity[];
  total: number;
  skip: number;
  take: number;
}

export interface ForecastPeriod {
  period: string;
  weighted_value: number;
  deal_count: number;
}

export interface ForecastResult {
  periods: ForecastPeriod[];
  total_weighted: number;
}

export interface Product {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  unitPrice: number;
  currency: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  gstRate: number;
  totalPrice: number;
  productId: string | null;
}

export interface Quote {
  id: string;
  quoteNumber: string;
  opportunityId: string;
  proposalId: string | null;
  subtotal: number;
  gstAmount: number;
  total: number;
  currency: string;
  status: string;
  validUntil: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  lineItems?: QuoteLineItem[];
}

export interface Proposal {
  id: string;
  opportunityId: string;
  title: string;
  version: number;
  content: Record<string, unknown> | null;
  status: string;
  sentAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  requiresApproval: boolean;
  quotes?: Quote[];
}

// ─── Create / Update payloads ────────────────────────────────────────────────

export interface OpportunityCreatePayload {
  title: string;
  value: number;
  currency?: string;
  probability: number;
  close_date?: string | null;
  service_type?: string | null;
  description?: string | null;
  pipeline_id?: string | null;
  stage_id?: string | null;
  account_id?: string | null;
  contact_id?: string | null;
}

export interface QuoteLineItemPayload {
  description: string;
  quantity: number;
  unit_price: number;
  discount?: number;
  gst_rate?: number;
  product_id?: string | null;
}

export interface QuoteCreatePayload {
  opportunity_id: string;
  proposal_id?: string | null;
  valid_until?: string | null;
  notes?: string | null;
  currency?: string;
  line_items: QuoteLineItemPayload[];
}

// ─── Pipeline API ─────────────────────────────────────────────────────────────

export async function fetchPipelines(): Promise<Pipeline[]> {
  const res = await apiClient.get<Pipeline[]>('/v1/pipeline/pipelines');
  return res.data as unknown as Pipeline[];
}

export async function fetchPipeline(pipelineId: string): Promise<Pipeline> {
  const res = await apiClient.get<Pipeline>(`/v1/pipeline/pipelines/${pipelineId}`);
  return res.data as unknown as Pipeline;
}

// ─── Opportunity API ──────────────────────────────────────────────────────────

export async function fetchOpportunities(params?: {
  pipeline_id?: string;
  stage_id?: string;
  status?: string;
  account_id?: string;
  skip?: number;
  take?: number;
}): Promise<OpportunityListResult> {
  const res = await apiClient.get<OpportunityListResult>('/v1/pipeline/opportunities', { params });
  const data = res.data as unknown as Opportunity[];
  const meta = (res as unknown as { config: unknown; headers: unknown } & { data: unknown })
  // Actually apiClient unwraps envelope so data is the items array, meta is in headers
  // The interceptor puts envelope.data in response.data
  // For list, envelope.data = items array, meta has total
  return {
    items: Array.isArray(res.data) ? (res.data as unknown as Opportunity[]) : (res.data as unknown as OpportunityListResult)?.items ?? [],
    total: 0,
    skip: params?.skip ?? 0,
    take: params?.take ?? 50,
  };
}

export async function fetchOpportunitiesRaw(params?: Record<string, unknown>): Promise<{ items: Opportunity[]; total: number }> {
  const res = await apiClient.get('/v1/pipeline/opportunities', { params });
  const raw = res.data as unknown;
  if (Array.isArray(raw)) {
    return { items: raw as Opportunity[], total: (raw as Opportunity[]).length };
  }
  const typed = raw as { items?: Opportunity[]; total?: number };
  return { items: typed?.items ?? [], total: typed?.total ?? 0 };
}

export async function fetchOpportunity(oppId: string): Promise<Opportunity> {
  const res = await apiClient.get<Opportunity>(`/v1/pipeline/opportunities/${oppId}`);
  return res.data as unknown as Opportunity;
}

export async function createOpportunity(payload: OpportunityCreatePayload): Promise<Opportunity> {
  const res = await apiClient.post<Opportunity>('/v1/pipeline/opportunities', payload);
  return res.data as unknown as Opportunity;
}

export async function updateOpportunity(
  oppId: string,
  payload: Partial<OpportunityCreatePayload>,
): Promise<Opportunity> {
  const res = await apiClient.patch<Opportunity>(`/v1/pipeline/opportunities/${oppId}`, payload);
  return res.data as unknown as Opportunity;
}

export async function deleteOpportunity(oppId: string): Promise<void> {
  await apiClient.delete(`/v1/pipeline/opportunities/${oppId}`);
}

export async function moveStage(oppId: string, stageId: string): Promise<Opportunity> {
  const res = await apiClient.post<Opportunity>(`/v1/pipeline/opportunities/${oppId}/stage`, {
    stage_id: stageId,
  });
  return res.data as unknown as Opportunity;
}

export async function fetchStageHistory(oppId: string): Promise<StageHistory[]> {
  const res = await apiClient.get<StageHistory[]>(
    `/v1/pipeline/opportunities/${oppId}/stage-history`,
  );
  return res.data as unknown as StageHistory[];
}

// ─── Forecast API ─────────────────────────────────────────────────────────────

export async function fetchForecast(params?: {
  group_by?: 'month' | 'quarter';
  pipeline_id?: string;
}): Promise<ForecastResult> {
  const res = await apiClient.get<ForecastResult>('/v1/pipeline/forecast', { params });
  return res.data as unknown as ForecastResult;
}

// ─── Product API ──────────────────────────────────────────────────────────────

export async function fetchProducts(isActive?: boolean): Promise<Product[]> {
  const res = await apiClient.get<Product[]>('/v1/pipeline/products', {
    params: { is_active: isActive },
  });
  return res.data as unknown as Product[];
}

// ─── Proposal API ─────────────────────────────────────────────────────────────

export async function fetchProposals(oppId: string): Promise<Proposal[]> {
  const res = await apiClient.get<Proposal[]>(`/v1/pipeline/opportunities/${oppId}/proposals`);
  return res.data as unknown as Proposal[];
}

export async function fetchProposal(proposalId: string): Promise<Proposal> {
  const res = await apiClient.get<Proposal>(`/v1/pipeline/proposals/${proposalId}`);
  return res.data as unknown as Proposal;
}

export async function createProposal(
  oppId: string,
  payload: { title: string; content?: Record<string, unknown> | null; expires_at?: string | null },
): Promise<Proposal> {
  const res = await apiClient.post<Proposal>(`/v1/pipeline/opportunities/${oppId}/proposals`, {
    opportunity_id: oppId,
    ...payload,
  });
  return res.data as unknown as Proposal;
}

export async function submitProposalForApproval(proposalId: string): Promise<Proposal> {
  const res = await apiClient.post<Proposal>(`/v1/pipeline/proposals/${proposalId}/submit-for-approval`);
  return res.data as unknown as Proposal;
}

export async function sendProposal(proposalId: string): Promise<Proposal> {
  const res = await apiClient.post<Proposal>(`/v1/pipeline/proposals/${proposalId}/send`);
  return res.data as unknown as Proposal;
}

// ─── Quote API ────────────────────────────────────────────────────────────────

export async function createQuote(payload: QuoteCreatePayload): Promise<Quote> {
  const res = await apiClient.post<Quote>('/v1/pipeline/quotes', payload);
  return res.data as unknown as Quote;
}
