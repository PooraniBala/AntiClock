/**
 * Lead React Query hooks (LEAD-10).
 * useLeads / useLead / useCreateLead / useUpdateLead / useConvertLead / useLeadDuplicates
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchLeads,
  fetchLead,
  createLead,
  updateLead,
  deleteLead,
  fetchLeadDuplicates,
  qualifyLead,
  convertLead,
  fetchLeadScore,
  fetchLeadStats,
  type LeadFilters,
  type LeadCreatePayload,
  type LeadUpdatePayload,
  type QualifyPayload,
  type ConvertLeadPayload,
} from '../api/lead-api';

export const LEADS_KEY = 'leads';

// ── Queries ──────────────────────────────────────────────────────────────────

export function useLeads(filters: LeadFilters = {}) {
  return useQuery({
    queryKey: [LEADS_KEY, 'list', filters],
    queryFn: () => fetchLeads(filters),
  });
}

export function useLead(id: string) {
  return useQuery({
    queryKey: [LEADS_KEY, id],
    queryFn: () => fetchLead(id),
    enabled: Boolean(id),
  });
}

export function useLeadDuplicates(id: string) {
  return useQuery({
    queryKey: [LEADS_KEY, id, 'duplicates'],
    queryFn: () => fetchLeadDuplicates(id),
    enabled: Boolean(id),
  });
}

export function useLeadScore(id: string) {
  return useQuery({
    queryKey: [LEADS_KEY, id, 'score'],
    queryFn: () => fetchLeadScore(id),
    enabled: Boolean(id),
  });
}

export function useLeadStats() {
  return useQuery({
    queryKey: [LEADS_KEY, 'stats'],
    queryFn: fetchLeadStats,
  });
}

// ── Mutations ────────────────────────────────────────────────────────────────

export function useCreateLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: LeadCreatePayload) => createLead(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [LEADS_KEY] });
    },
  });
}

export function useUpdateLead(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: LeadUpdatePayload) => updateLead(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [LEADS_KEY, id] });
      void qc.invalidateQueries({ queryKey: [LEADS_KEY, 'list'] });
    },
  });
}

export function useDeleteLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteLead(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [LEADS_KEY] });
    },
  });
}

export function useQualifyLead(leadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: QualifyPayload) => qualifyLead(leadId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [LEADS_KEY, leadId] });
      void qc.invalidateQueries({ queryKey: [LEADS_KEY, 'list'] });
    },
  });
}

export function useConvertLead(leadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ConvertLeadPayload) => convertLead(leadId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [LEADS_KEY] });
    },
  });
}
