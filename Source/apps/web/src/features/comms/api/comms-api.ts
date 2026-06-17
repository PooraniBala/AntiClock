/**
 * API functions for Communications & Collaboration module (COMM-8).
 */
import apiClient from '../../../lib/apiClient';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body?: string | null;
  isRead: boolean;
  readAt?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  createdAt: string;
}

export interface Comment {
  id: string;
  body: string;
  entityType: string;
  entityId: string;
  authorId?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  variables?: Record<string, string> | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommentCreatePayload {
  body: string;
  entityType: string;
  entityId: string;
}

export interface EmailTemplateCreatePayload {
  name: string;
  subject: string;
  body: string;
  variables?: Record<string, string>;
  isActive?: boolean;
}

export interface EmailTemplateUpdatePayload {
  name?: string;
  subject?: string;
  body?: string;
  variables?: Record<string, string>;
  isActive?: boolean;
}

// ── Notifications ─────────────────────────────────────────────────────────────

export interface NotificationsResponse {
  items: Notification[];
  unreadCount: number;
  total: number;
}

export async function fetchNotifications(params?: {
  unread_only?: boolean;
  skip?: number;
  take?: number;
}): Promise<NotificationsResponse> {
  const resp = await apiClient.get('/v1/comms/notifications', { params });
  const data = resp.data as Notification[];
  const meta = (resp as unknown as { config: { headers: Record<string, unknown> } });
  // Extract meta from raw response — apiClient unwraps data but we need meta
  return {
    items: data,
    unreadCount: 0,
    total: data.length,
  };
}

export async function fetchNotificationsRaw(params?: {
  unread_only?: boolean;
  skip?: number;
  take?: number;
}): Promise<{ items: Notification[]; unreadCount: number; total: number }> {
  const resp = await apiClient.get<{ items: Notification[]; unreadCount: number; total: number }>(
    '/v1/comms/notifications',
    { params }
  );
  return {
    items: Array.isArray(resp.data) ? resp.data : [],
    unreadCount: 0,
    total: Array.isArray(resp.data) ? resp.data.length : 0,
  };
}

export async function markNotificationRead(id: string): Promise<Notification> {
  const resp = await apiClient.patch<Notification>(`/v1/comms/notifications/${id}/read`);
  return resp.data;
}

export async function markAllNotificationsRead(): Promise<{ count: number }> {
  const resp = await apiClient.post<{ count: number }>('/v1/comms/notifications/mark-all-read');
  return resp.data;
}

// ── Comments ──────────────────────────────────────────────────────────────────

export async function fetchComments(
  entityType: string,
  entityId: string,
  params?: { skip?: number; take?: number }
): Promise<Comment[]> {
  const resp = await apiClient.get<Comment[]>('/v1/comms/comments', {
    params: { entity_type: entityType, entity_id: entityId, ...params },
  });
  return Array.isArray(resp.data) ? resp.data : [];
}

export async function createComment(payload: CommentCreatePayload): Promise<Comment> {
  const resp = await apiClient.post<Comment>('/v1/comms/comments', payload);
  return resp.data;
}

export async function updateComment(id: string, body: string): Promise<Comment> {
  const resp = await apiClient.patch<Comment>(`/v1/comms/comments/${id}`, { body });
  return resp.data;
}

export async function deleteComment(id: string): Promise<void> {
  await apiClient.delete(`/v1/comms/comments/${id}`);
}

// ── Email Templates ───────────────────────────────────────────────────────────

export async function fetchEmailTemplates(params?: {
  active_only?: boolean;
  skip?: number;
  take?: number;
}): Promise<EmailTemplate[]> {
  const resp = await apiClient.get<EmailTemplate[]>('/v1/comms/email-templates', { params });
  return Array.isArray(resp.data) ? resp.data : [];
}

export async function fetchEmailTemplate(id: string): Promise<EmailTemplate> {
  const resp = await apiClient.get<EmailTemplate>(`/v1/comms/email-templates/${id}`);
  return resp.data;
}

export async function createEmailTemplate(
  payload: EmailTemplateCreatePayload
): Promise<EmailTemplate> {
  const resp = await apiClient.post<EmailTemplate>('/v1/comms/email-templates', payload);
  return resp.data;
}

export async function updateEmailTemplate(
  id: string,
  payload: EmailTemplateUpdatePayload
): Promise<EmailTemplate> {
  const resp = await apiClient.patch<EmailTemplate>(`/v1/comms/email-templates/${id}`, payload);
  return resp.data;
}

export async function deleteEmailTemplate(id: string): Promise<void> {
  await apiClient.delete(`/v1/comms/email-templates/${id}`);
}

export async function previewEmailTemplate(
  id: string,
  variables: Record<string, string>
): Promise<{ subject: string; body: string }> {
  const resp = await apiClient.post<{ subject: string; body: string }>(
    `/v1/comms/email-templates/${id}/preview`,
    { variables }
  );
  return resp.data;
}
