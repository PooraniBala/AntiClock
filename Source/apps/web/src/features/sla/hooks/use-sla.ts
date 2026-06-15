/**
 * SLA Management — React Query hooks (SLA-7)
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchSlaPolicies,
  fetchSlaPolicy,
  createSlaPolicy,
  updateSlaPolicy,
  deleteSlaPolicy,
  fetchTrackerForTicket,
  fetchSlaCompliance,
  runEscalationScan,
  type CreateSLAPolicyPayload,
  type UpdateSLAPolicyPayload,
} from '../api/sla-api';

export const SLA_KEYS = {
  all: ['sla'] as const,
  policies: (activeOnly?: boolean) => ['sla', 'policies', { activeOnly }] as const,
  policy: (id: string) => ['sla', 'policies', id] as const,
  tracker: (ticketId: string) => ['sla', 'tracker', ticketId] as const,
  compliance: () => ['sla', 'compliance'] as const,
};

export function useSlaPolicies(activeOnly = false): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: SLA_KEYS.policies(activeOnly),
    queryFn: () => fetchSlaPolicies(activeOnly),
  });
}

export function useSlaPolicy(id: string): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: SLA_KEYS.policy(id),
    queryFn: () => fetchSlaPolicy(id),
    enabled: !!id,
  });
}

export function useSlaTracker(ticketId: string): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: SLA_KEYS.tracker(ticketId),
    queryFn: () => fetchTrackerForTicket(ticketId),
    enabled: !!ticketId,
    refetchInterval: 30_000, // Refresh every 30s for live countdown
  });
}

export function useSlaCompliance(): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: SLA_KEYS.compliance(),
    queryFn: fetchSlaCompliance,
  });
}

export function useCreateSlaPolicy(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSLAPolicyPayload) => createSlaPolicy(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SLA_KEYS.all });
    },
  });
}

export function useUpdateSlaPolicy(id: string): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateSLAPolicyPayload) => updateSlaPolicy(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SLA_KEYS.all });
      void qc.invalidateQueries({ queryKey: SLA_KEYS.policy(id) });
    },
  });
}

export function useDeleteSlaPolicy(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteSlaPolicy(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SLA_KEYS.all });
    },
  });
}

export function useRunEscalationScan(): ReturnType<typeof useMutation> {
  return useMutation({
    mutationFn: (thresholdMinutes?: number) => runEscalationScan(thresholdMinutes),
  });
}
