/**
 * TanStack Query hooks for Communications module (COMM-8).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchNotificationsRaw,
  markNotificationRead,
  markAllNotificationsRead,
  fetchComments,
  createComment,
  updateComment,
  deleteComment,
  fetchEmailTemplates,
  fetchEmailTemplate,
  createEmailTemplate,
  updateEmailTemplate,
  deleteEmailTemplate,
  previewEmailTemplate,
  type CommentCreatePayload,
  type EmailTemplateCreatePayload,
  type EmailTemplateUpdatePayload,
} from '../api/comms-api';

const NOTIFICATIONS_KEY = ['notifications'] as const;
const COMMENTS_KEY = ['comments'] as const;
const EMAIL_TEMPLATES_KEY = ['email-templates'] as const;

// ── Notifications ─────────────────────────────────────────────────────────────

export function useNotifications(params?: { unread_only?: boolean; skip?: number; take?: number }) {
  return useQuery({
    queryKey: [...NOTIFICATIONS_KEY, params],
    queryFn: () => fetchNotificationsRaw(params),
    refetchInterval: 30_000, // poll every 30s for new notifications
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    },
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    },
  });
}

// ── Comments ──────────────────────────────────────────────────────────────────

export function useComments(entityType: string, entityId: string) {
  return useQuery({
    queryKey: [...COMMENTS_KEY, entityType, entityId],
    queryFn: () => fetchComments(entityType, entityId),
    enabled: !!entityType && !!entityId,
  });
}

export function useCreateComment(entityType: string, entityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CommentCreatePayload) => createComment(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...COMMENTS_KEY, entityType, entityId] });
    },
  });
}

export function useUpdateComment(entityType: string, entityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => updateComment(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...COMMENTS_KEY, entityType, entityId] });
    },
  });
}

export function useDeleteComment(entityType: string, entityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteComment(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...COMMENTS_KEY, entityType, entityId] });
    },
  });
}

// ── Email Templates ───────────────────────────────────────────────────────────

export function useEmailTemplates(params?: { active_only?: boolean }) {
  return useQuery({
    queryKey: [...EMAIL_TEMPLATES_KEY, params],
    queryFn: () => fetchEmailTemplates(params),
  });
}

export function useEmailTemplate(id: string) {
  return useQuery({
    queryKey: [...EMAIL_TEMPLATES_KEY, id],
    queryFn: () => fetchEmailTemplate(id),
    enabled: !!id,
  });
}

export function useCreateEmailTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: EmailTemplateCreatePayload) => createEmailTemplate(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: EMAIL_TEMPLATES_KEY });
    },
  });
}

export function useUpdateEmailTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: EmailTemplateUpdatePayload }) =>
      updateEmailTemplate(id, payload),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: EMAIL_TEMPLATES_KEY });
      void qc.invalidateQueries({ queryKey: [...EMAIL_TEMPLATES_KEY, id] });
    },
  });
}

export function useDeleteEmailTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteEmailTemplate(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: EMAIL_TEMPLATES_KEY });
    },
  });
}

export function usePreviewEmailTemplate() {
  return useMutation({
    mutationFn: ({ id, variables }: { id: string; variables: Record<string, string> }) =>
      previewEmailTemplate(id, variables),
  });
}
