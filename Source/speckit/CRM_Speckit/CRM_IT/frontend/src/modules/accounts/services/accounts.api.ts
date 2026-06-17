const BASE = '/api/v1/accounts';

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

async function handleResponse<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw body;
  return body as T;
}

export interface AccountSummary {
  id: string;
  name: string;
  industry: string | null;
  account_type: string;
  status: string;
  owner_id: string;
  created_at: string;
}

export interface AccountDetail extends AccountSummary {
  website: string | null;
  billing_street: string | null;
  billing_city: string | null;
  billing_state: string | null;
  billing_country: string | null;
  billing_postal_code: string | null;
  employee_count: number | null;
  annual_revenue: number | null;
  source: string;
  converted_from_lead_id: string | null;
  parent_account_id: string | null;
  engagement_score: 'HIGH' | 'MEDIUM' | 'LOW';
  days_since_last_interaction: number | null;
  created_by: string;
  updated_at: string;
  archived_at: string | null;
}

export interface PaginatedAccounts {
  data: AccountSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface ListAccountsQuery {
  q?: string;
  account_type?: string;
  status?: string;
  owner_id?: string;
  page?: number;
  limit?: number;
}

export async function createAccount(payload: Record<string, unknown>, token: string) {
  const res = await fetch(BASE, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return handleResponse<AccountDetail & { duplicate_warning: boolean }>(res);
}

export async function listAccounts(query: ListAccountsQuery, token: string): Promise<PaginatedAccounts> {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => { if (v != null) params.set(k, String(v)); });
  const res = await fetch(`${BASE}?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  return handleResponse<PaginatedAccounts>(res);
}

export async function getAccount(id: string, token: string): Promise<AccountDetail> {
  const res = await fetch(`${BASE}/${id}`, { headers: { Authorization: `Bearer ${token}` } });
  return handleResponse<AccountDetail>(res);
}

export async function patchAccount(id: string, changes: Record<string, unknown>, token: string): Promise<AccountDetail> {
  const res = await fetch(`${BASE}/${id}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(changes),
  });
  return handleResponse<AccountDetail>(res);
}

export async function changeAccountStatus(id: string, status: string, token: string) {
  const res = await fetch(`${BASE}/${id}/status`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ status }),
  });
  return handleResponse<{ id: string; status: string }>(res);
}

export async function reassignAccountOwner(id: string, owner_id: string, token: string) {
  const res = await fetch(`${BASE}/${id}/owner`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ owner_id }),
  });
  return handleResponse<{ id: string; owner_id: string }>(res);
}

export async function archiveAccount(id: string, token: string) {
  const res = await fetch(`${BASE}/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw await res.json().catch(() => ({}));
}

export async function getAuditLog(id: string, token: string, page = 1, limit = 25) {
  const res = await fetch(`${BASE}/${id}/audit-log?page=${page}&limit=${limit}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return handleResponse<{ data: unknown[]; total: number; page: number; limit: number }>(res);
}

export async function setParentAccount(id: string, parent_account_id: string | null, token: string) {
  const res = await fetch(`${BASE}/${id}/parent`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ parent_account_id }),
  });
  return handleResponse<AccountDetail>(res);
}

export async function getHierarchy(id: string, token: string) {
  const res = await fetch(`${BASE}/${id}/hierarchy`, { headers: { Authorization: `Bearer ${token}` } });
  return handleResponse<unknown>(res);
}

export async function addNote(id: string, content: string, token: string) {
  const res = await fetch(`${BASE}/${id}/notes`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ content }),
  });
  return handleResponse<{ id: string; content: string; created_at: string }>(res);
}

export async function getNotes(id: string, token: string, page = 1, limit = 25) {
  const res = await fetch(`${BASE}/${id}/notes?page=${page}&limit=${limit}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return handleResponse<{ data: unknown[]; total: number; page: number; limit: number }>(res);
}

export async function getTimeline(id: string, token: string, page = 1, limit = 25) {
  const res = await fetch(`${BASE}/${id}/activities?page=${page}&limit=${limit}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return handleResponse<{ data: unknown[]; total: number; page: number; limit: number }>(res);
}

export async function uploadDocument(id: string, formData: FormData, token: string) {
  const res = await fetch(`${BASE}/${id}/documents`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  return handleResponse<unknown>(res);
}

export async function listDocuments(id: string, token: string) {
  const res = await fetch(`${BASE}/${id}/documents`, { headers: { Authorization: `Bearer ${token}` } });
  return handleResponse<{ data: unknown[]; total: number }>(res);
}

export function getDocumentDownloadUrl(accountId: string, docId: string) {
  return `${BASE}/${accountId}/documents/${docId}/download`;
}

export async function deleteDocument(accountId: string, docId: string, token: string) {
  const res = await fetch(`${BASE}/${accountId}/documents/${docId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw await res.json().catch(() => ({}));
}
