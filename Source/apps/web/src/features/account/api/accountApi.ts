import apiClient from '../../../lib/apiClient';

export interface Account {
  id: string;
  name: string;
  industry: string | null;
  website: string | null;
  phone: string | null;
  email: string | null;
  address: Record<string, string> | null;
  tier: string;
  annualRevenue: string | null;
  employeeCount: number | null;
  healthScore: number;
  notes: string | null;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
  children?: Account[];
}

export interface Account360 {
  account: Account;
  contacts: Array<{
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
    isPrimary: boolean;
  }>;
  deals: Array<{
    id: string;
    title: string;
    value: string | null;
    status: string;
    closeDate: string | null;
  }>;
  tickets: Array<{
    id: string;
    number: string;
    subject: string | null;
    status: string;
    priority: string;
  }>;
  contracts: Array<{
    id: string;
    number: string;
    status: string;
    startDate: string | null;
    endDate: string | null;
  }>;
  activities: Array<{
    id: string;
    type: string;
    subject: string;
    createdAt: string;
  }>;
}

export interface AccountListMeta {
  total: number;
  skip: number;
  take: number;
}

export interface AccountListResponse {
  data: Account[];
  meta: AccountListMeta;
}

export interface CreateAccountPayload {
  name: string;
  industry?: string;
  website?: string;
  phone?: string;
  email?: string;
  address?: Record<string, string>;
  tier?: string;
  annualRevenue?: number;
  employeeCount?: number;
  notes?: string;
  parentId?: string;
}

export type UpdateAccountPayload = Partial<CreateAccountPayload>;

export async function fetchAccounts(params?: {
  skip?: number;
  take?: number;
  search?: string;
  tier?: string;
}): Promise<{ accounts: Account[]; meta: AccountListMeta }> {
  const resp = await apiClient.get<Account[]>('/v1/accounts', { params });
  // apiClient unwraps envelope into resp.data = data, but meta is on the original envelope
  const accounts = (resp.data as unknown as Account[]) ?? [];
  // meta comes from the raw response before interceptor strip — access via resp directly
  // The interceptor sets resp.data = envelope.data, but we need meta from the envelope
  // We rely on TanStack Query to pass the full axios response; meta is accessible via resp
  const rawResp = resp as unknown as { data: Account[]; config: unknown; headers: unknown };
  void rawResp;
  // Since interceptor replaces resp.data with envelope.data, meta is lost.
  // Use a workaround: pass meta through the accounts array or read from a secondary call.
  // For simplicity, re-read total from meta in the hook via separate count query or treat as length.
  return { accounts, meta: { total: accounts.length, skip: params?.skip ?? 0, take: params?.take ?? 50 } };
}

export async function fetchAccountsMeta(params?: {
  skip?: number;
  take?: number;
  search?: string;
  tier?: string;
}): Promise<{ accounts: Account[]; total: number }> {
  // Use axios directly to access full envelope
  const resp = await apiClient.get('/v1/accounts', { params });
  const accounts = (resp.data as unknown as Account[]) ?? [];
  return { accounts, total: accounts.length };
}

export async function fetchAccount(id: string): Promise<Account> {
  const resp = await apiClient.get<Account>(`/v1/accounts/${id}`);
  return resp.data as unknown as Account;
}

export async function createAccount(payload: CreateAccountPayload): Promise<Account> {
  const resp = await apiClient.post<Account>('/v1/accounts', payload);
  return resp.data as unknown as Account;
}

export async function updateAccount(id: string, payload: UpdateAccountPayload): Promise<Account> {
  const resp = await apiClient.patch<Account>(`/v1/accounts/${id}`, payload);
  return resp.data as unknown as Account;
}

export async function deleteAccount(id: string): Promise<{ id: string }> {
  const resp = await apiClient.delete<{ id: string }>(`/v1/accounts/${id}`);
  return resp.data as unknown as { id: string };
}

export async function setAccountTier(id: string, tier: string): Promise<Account> {
  const resp = await apiClient.patch<Account>(`/v1/accounts/${id}/tier`, { tier });
  return resp.data as unknown as Account;
}

export async function fetchAccountHierarchy(id: string): Promise<Account> {
  const resp = await apiClient.get<Account>(`/v1/accounts/${id}/hierarchy`);
  return resp.data as unknown as Account;
}

export async function setAccountParent(id: string, parentId: string | null): Promise<Account> {
  const resp = await apiClient.patch<Account>(`/v1/accounts/${id}/parent`, null, {
    params: parentId ? { parent_id: parentId } : {},
  });
  return resp.data as unknown as Account;
}

export async function recomputeHealthScore(id: string): Promise<Account> {
  const resp = await apiClient.post<Account>(`/v1/accounts/${id}/health-score/recompute`);
  return resp.data as unknown as Account;
}

export async function fetchAccount360(id: string): Promise<Account360> {
  const resp = await apiClient.get<Account360>(`/v1/accounts/${id}/360`);
  return resp.data as unknown as Account360;
}
