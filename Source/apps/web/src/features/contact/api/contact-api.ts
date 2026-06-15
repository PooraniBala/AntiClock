/**
 * Contact API client (CONT-6).
 * All calls go through apiClient which unwraps the {data, error, meta} envelope.
 */
import apiClient from '../../../lib/apiClient';

// ── Types ──────────────────────────────────────────────────────────────────

export type InteractionType = 'CALL' | 'EMAIL' | 'MEETING' | 'NOTE' | 'DEMO' | 'VISIT' | 'LINKEDIN' | 'OTHER';

export type ContactRoleTag =
  | 'Decision Maker'
  | 'Influencer'
  | 'End User'
  | 'Technical POC'
  | 'Champion'
  | 'Blocker';

export interface AccountAssociation {
  id: string;
  account_id: string;
  account_name?: string | null;
  role?: string | null;
  is_primary: boolean;
  created_at: string;
}

export interface RoleTag {
  id: string;
  role: string;
  created_at: string;
}

export interface Interaction {
  id: string;
  type: InteractionType;
  subject: string;
  body?: string | null;
  occurred_at: string;
  created_at: string;
  contact_id: string;
}

export interface Contact {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string | null;
  mobile?: string | null;
  job_title?: string | null;
  department?: string | null;
  linkedin_url?: string | null;
  notes?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  accounts: AccountAssociation[];
  roles: RoleTag[];
  interactions: Interaction[];
}

export interface ContactListResponse {
  items: Contact[];
  total: number;
  page: number;
  page_size: number;
}

export interface ContactFilters {
  page?: number;
  page_size?: number;
  search?: string;
  account_id?: string;
  role_tag?: string;
}

export interface ContactCreatePayload {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  mobile?: string;
  job_title?: string;
  department?: string;
  linkedin_url?: string;
  notes?: string;
}

export interface ContactUpdatePayload {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  mobile?: string;
  job_title?: string;
  department?: string;
  linkedin_url?: string;
  notes?: string;
  is_active?: boolean;
}

export interface AttachAccountPayload {
  account_id: string;
  role?: string;
  is_primary?: boolean;
}

export interface InteractionCreatePayload {
  type: InteractionType;
  subject: string;
  body?: string;
  occurred_at?: string;
}

// ── API functions ──────────────────────────────────────────────────────────

export async function fetchContacts(filters: ContactFilters = {}): Promise<{ items: Contact[]; meta: { total: number; page: number; page_size: number } }> {
  const resp = await apiClient.get<Contact[]>('/v1/contacts', { params: filters });
  return {
    items: resp.data as unknown as Contact[],
    meta: (resp as unknown as { meta: { total: number; page: number; page_size: number } }).meta ?? { total: 0, page: 1, page_size: 20 },
  };
}

export async function fetchContact(id: string): Promise<Contact> {
  const resp = await apiClient.get<Contact>(`/v1/contacts/${id}`);
  return resp.data;
}

export async function createContact(payload: ContactCreatePayload): Promise<Contact> {
  const resp = await apiClient.post<Contact>('/v1/contacts', payload);
  return resp.data;
}

export async function updateContact(id: string, payload: ContactUpdatePayload): Promise<Contact> {
  const resp = await apiClient.patch<Contact>(`/v1/contacts/${id}`, payload);
  return resp.data;
}

export async function deleteContact(id: string): Promise<void> {
  await apiClient.delete(`/v1/contacts/${id}`);
}

// ── Account associations ───────────────────────────────────────────────────

export async function fetchContactAccounts(contactId: string): Promise<AccountAssociation[]> {
  const resp = await apiClient.get<AccountAssociation[]>(`/v1/contacts/${contactId}/accounts`);
  return resp.data;
}

export async function attachAccount(contactId: string, payload: AttachAccountPayload): Promise<AccountAssociation> {
  const resp = await apiClient.post<AccountAssociation>(`/v1/contacts/${contactId}/accounts`, payload);
  return resp.data;
}

export async function detachAccount(contactId: string, accountId: string): Promise<void> {
  await apiClient.delete(`/v1/contacts/${contactId}/accounts/${accountId}`);
}

// ── Interactions ───────────────────────────────────────────────────────────

export async function fetchInteractions(contactId: string, params?: { page?: number; page_size?: number }): Promise<{ items: Interaction[]; meta: { total: number } }> {
  const resp = await apiClient.get<Interaction[]>(`/v1/contacts/${contactId}/interactions`, { params });
  return {
    items: resp.data as unknown as Interaction[],
    meta: (resp as unknown as { meta: { total: number } }).meta ?? { total: 0 },
  };
}

export async function createInteraction(contactId: string, payload: InteractionCreatePayload): Promise<Interaction> {
  const resp = await apiClient.post<Interaction>(`/v1/contacts/${contactId}/interactions`, payload);
  return resp.data;
}
