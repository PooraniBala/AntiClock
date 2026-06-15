/**
 * Ticket API client (TICK-6)
 * All calls go through apiClient which unwraps the {data, error, meta} envelope.
 */
import apiClient from '../../../lib/apiClient';

// ── Types ─────────────────────────────────────────────────────────────────────

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'PENDING_CUSTOMER' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TicketCategory =
  | 'BUG'
  | 'FEATURE_REQUEST'
  | 'SUPPORT'
  | 'BILLING'
  | 'GENERAL'
  | 'ONBOARDING';
export type TicketChannel = 'EMAIL' | 'PHONE' | 'PORTAL' | 'CHAT' | 'MANUAL';

export interface Ticket {
  id: string;
  ticketNumber: string;
  subject: string;
  description?: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  category: TicketCategory;
  channel: TicketChannel;
  resolvedAt?: string | null;
  closedAt?: string | null;
  firstResponseAt?: string | null;
  assigneeId?: string | null;
  accountId?: string | null;
  contactId?: string | null;
  projectId?: string | null;
  createdAt: string;
  updatedAt: string;
  notes?: TicketNote[];
}

export interface TicketNote {
  id: string;
  body: string;
  isInternal: boolean;
  ticketId: string;
  createdAt: string;
  updatedAt: string;
}

export interface TicketCreatePayload {
  subject: string;
  description?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: TicketCategory;
  channel?: TicketChannel;
  assigneeId?: string;
  accountId?: string;
  contactId?: string;
  projectId?: string;
}

export interface TicketUpdatePayload {
  subject?: string;
  description?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: TicketCategory;
  channel?: TicketChannel;
  assigneeId?: string;
  accountId?: string;
  contactId?: string;
  projectId?: string;
}

export interface TicketNoteCreatePayload {
  body: string;
  isInternal?: boolean;
}

// ── Ticket API ────────────────────────────────────────────────────────────────

export async function fetchTickets(params?: {
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: TicketCategory;
  assignee_id?: string;
  account_id?: string;
  skip?: number;
  take?: number;
}): Promise<Ticket[]> {
  const resp = await apiClient.get<Ticket[]>('/v1/tickets', { params });
  return resp.data;
}

export async function fetchTicket(id: string): Promise<Ticket> {
  const resp = await apiClient.get<Ticket>(`/v1/tickets/${id}`);
  return resp.data;
}

export async function createTicket(payload: TicketCreatePayload): Promise<Ticket> {
  const resp = await apiClient.post<Ticket>('/v1/tickets', payload);
  return resp.data;
}

export async function updateTicket(id: string, payload: TicketUpdatePayload): Promise<Ticket> {
  const resp = await apiClient.patch<Ticket>(`/v1/tickets/${id}`, payload);
  return resp.data;
}

export async function deleteTicket(id: string): Promise<void> {
  await apiClient.delete(`/v1/tickets/${id}`);
}

// ── Notes API ─────────────────────────────────────────────────────────────────

export async function fetchTicketNotes(
  ticketId: string,
  includeInternal?: boolean,
): Promise<TicketNote[]> {
  const resp = await apiClient.get<TicketNote[]>(`/v1/tickets/${ticketId}/notes`, {
    params: includeInternal === undefined ? {} : { include_internal: includeInternal },
  });
  return resp.data;
}

export async function addTicketNote(
  ticketId: string,
  payload: TicketNoteCreatePayload,
): Promise<TicketNote> {
  const resp = await apiClient.post<TicketNote>(`/v1/tickets/${ticketId}/notes`, payload);
  return resp.data;
}
