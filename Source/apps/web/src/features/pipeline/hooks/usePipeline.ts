/**
 * Pipeline TanStack Query hooks (PIPE-10)
 * Provides: useOpportunities, useDeal, useMoveStage, useForecast, useProposal
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchOpportunitiesRaw,
  fetchOpportunity,
  createOpportunity,
  updateOpportunity,
  deleteOpportunity,
  moveStage,
  fetchForecast,
  fetchPipelines,
  fetchPipeline,
  fetchProducts,
  fetchProposals,
  fetchProposal,
  createProposal,
  submitProposalForApproval,
  sendProposal,
  createQuote,
  type OpportunityCreatePayload,
  type QuoteCreatePayload,
} from '../api/pipelineApi';

// ─── Keys ────────────────────────────────────────────────────────────────────

export const PIPE_KEYS = {
  pipelines: ['pipelines'] as const,
  pipeline: (id: string) => ['pipelines', id] as const,
  opportunities: (filters?: Record<string, unknown>) =>
    ['opportunities', filters] as const,
  opportunity: (id: string) => ['opportunities', id] as const,
  forecast: (params?: Record<string, unknown>) => ['forecast', params] as const,
  products: () => ['products'] as const,
  proposals: (oppId: string) => ['proposals', oppId] as const,
  proposal: (id: string) => ['proposal', id] as const,
};

// ─── Pipelines ───────────────────────────────────────────────────────────────

export function usePipelines(): ReturnType<typeof useQuery> {
  return useQuery({ queryKey: PIPE_KEYS.pipelines, queryFn: fetchPipelines });
}

export function usePipeline(id: string): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: PIPE_KEYS.pipeline(id),
    queryFn: () => fetchPipeline(id),
    enabled: Boolean(id),
  });
}

// ─── Opportunities ───────────────────────────────────────────────────────────

export function useOpportunities(filters?: {
  pipeline_id?: string;
  stage_id?: string;
  status?: string;
  account_id?: string;
  skip?: number;
  take?: number;
}): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: PIPE_KEYS.opportunities(filters as Record<string, unknown>),
    queryFn: () => fetchOpportunitiesRaw(filters as Record<string, unknown>),
  });
}

export function useDeal(id: string): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: PIPE_KEYS.opportunity(id),
    queryFn: () => fetchOpportunity(id),
    enabled: Boolean(id),
  });
}

export function useCreateOpportunity(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: OpportunityCreatePayload) => createOpportunity(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['opportunities'] });
    },
  });
}

export function useUpdateOpportunity(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<OpportunityCreatePayload> }) =>
      updateOpportunity(id, payload),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['opportunities'] });
      qc.invalidateQueries({ queryKey: PIPE_KEYS.opportunity(vars.id) });
    },
  });
}

export function useDeleteOpportunity(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteOpportunity(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['opportunities'] });
    },
  });
}

// ─── Stage Move ───────────────────────────────────────────────────────────────

export function useMoveStage(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ oppId, stageId }: { oppId: string; stageId: string }) =>
      moveStage(oppId, stageId),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['opportunities'] });
      qc.invalidateQueries({ queryKey: PIPE_KEYS.opportunity(vars.oppId) });
    },
  });
}

// ─── Forecast ─────────────────────────────────────────────────────────────────

export function useForecast(params?: {
  group_by?: 'month' | 'quarter';
  pipeline_id?: string;
}): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: PIPE_KEYS.forecast(params as Record<string, unknown>),
    queryFn: () => fetchForecast(params),
  });
}

// ─── Products ─────────────────────────────────────────────────────────────────

export function useProducts(): ReturnType<typeof useQuery> {
  return useQuery({ queryKey: PIPE_KEYS.products(), queryFn: () => fetchProducts(true) });
}

// ─── Proposals ───────────────────────────────────────────────────────────────

export function useProposals(oppId: string): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: PIPE_KEYS.proposals(oppId),
    queryFn: () => fetchProposals(oppId),
    enabled: Boolean(oppId),
  });
}

export function useProposal(id: string): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: PIPE_KEYS.proposal(id),
    queryFn: () => fetchProposal(id),
    enabled: Boolean(id),
  });
}

export function useCreateProposal(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      oppId,
      payload,
    }: {
      oppId: string;
      payload: { title: string; content?: Record<string, unknown> | null; expires_at?: string | null };
    }) => createProposal(oppId, payload),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: PIPE_KEYS.proposals(vars.oppId) });
    },
  });
}

export function useSubmitForApproval(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (proposalId: string) => submitProposalForApproval(proposalId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['proposals'] });
    },
  });
}

export function useSendProposal(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (proposalId: string) => sendProposal(proposalId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['proposals'] });
    },
  });
}

export function useCreateQuote(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: QuoteCreatePayload) => createQuote(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['proposals'] });
    },
  });
}
