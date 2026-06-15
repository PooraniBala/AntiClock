/**
 * TanStack Query hooks for Contacts (CONT-6).
 * useContacts / useContact / useCreateContact / useUpdateContact / useContactInteractions
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchContacts,
  fetchContact,
  createContact,
  updateContact,
  deleteContact,
  fetchContactAccounts,
  attachAccount,
  detachAccount,
  fetchInteractions,
  createInteraction,
  type ContactFilters,
  type ContactCreatePayload,
  type ContactUpdatePayload,
  type AttachAccountPayload,
  type InteractionCreatePayload,
} from '../api/contact-api';

export const CONTACTS_KEY = 'contacts';

// ── Queries ──────────────────────────────────────────────────────────────────

export function useContacts(filters: ContactFilters = {}) {
  return useQuery({
    queryKey: [CONTACTS_KEY, 'list', filters],
    queryFn: () => fetchContacts(filters),
  });
}

export function useContact(id: string) {
  return useQuery({
    queryKey: [CONTACTS_KEY, id],
    queryFn: () => fetchContact(id),
    enabled: Boolean(id),
  });
}

export function useContactAccounts(contactId: string) {
  return useQuery({
    queryKey: [CONTACTS_KEY, contactId, 'accounts'],
    queryFn: () => fetchContactAccounts(contactId),
    enabled: Boolean(contactId),
  });
}

export function useContactInteractions(contactId: string, params?: { page?: number; page_size?: number }) {
  return useQuery({
    queryKey: [CONTACTS_KEY, contactId, 'interactions', params],
    queryFn: () => fetchInteractions(contactId, params),
    enabled: Boolean(contactId),
  });
}

// ── Mutations ────────────────────────────────────────────────────────────────

export function useCreateContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ContactCreatePayload) => createContact(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CONTACTS_KEY] });
    },
  });
}

export function useUpdateContact(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ContactUpdatePayload) => updateContact(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CONTACTS_KEY, id] });
      void qc.invalidateQueries({ queryKey: [CONTACTS_KEY, 'list'] });
    },
  });
}

export function useDeleteContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteContact(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CONTACTS_KEY] });
    },
  });
}

export function useAttachAccount(contactId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: AttachAccountPayload) => attachAccount(contactId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CONTACTS_KEY, contactId, 'accounts'] });
      void qc.invalidateQueries({ queryKey: [CONTACTS_KEY, contactId] });
    },
  });
}

export function useDetachAccount(contactId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) => detachAccount(contactId, accountId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CONTACTS_KEY, contactId, 'accounts'] });
    },
  });
}

export function useCreateInteraction(contactId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: InteractionCreatePayload) => createInteraction(contactId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CONTACTS_KEY, contactId, 'interactions'] });
      void qc.invalidateQueries({ queryKey: [CONTACTS_KEY, contactId] });
    },
  });
}
