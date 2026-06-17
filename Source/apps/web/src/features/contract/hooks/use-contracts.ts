/**
 * TanStack Query hooks for contracts (CONTR-7).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchContracts,
  fetchContract,
  createContract,
  updateContract,
  deleteContract,
  fetchRenewalPipeline,
  fetchAmendments,
  createAmendment,
  createSignatureRequest,
  applySignatureCallback,
  type ContractCreatePayload,
  type ContractUpdatePayload,
  type AmendmentCreatePayload,
  type SignatureCreatePayload,
  type SignatureCallbackPayload,
} from '../api/contract-api';

const CONTRACTS_KEY = ['contracts'] as const;
const RENEWALS_KEY = ['contracts', 'renewals'] as const;

// ── Contracts ─────────────────────────────────────────────────────────────────

export function useContracts(params?: Parameters<typeof fetchContracts>[0]) {
  return useQuery({
    queryKey: [...CONTRACTS_KEY, params],
    queryFn: () => fetchContracts(params),
  });
}

export function useContract(id: string) {
  return useQuery({
    queryKey: [...CONTRACTS_KEY, id],
    queryFn: () => fetchContract(id),
    enabled: !!id,
  });
}

export function useCreateContract() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ContractCreatePayload) => createContract(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CONTRACTS_KEY });
    },
  });
}

export function useUpdateContract() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ContractUpdatePayload }) =>
      updateContract(id, payload),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: CONTRACTS_KEY });
      void qc.invalidateQueries({ queryKey: [...CONTRACTS_KEY, id] });
    },
  });
}

export function useDeleteContract() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteContract(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CONTRACTS_KEY });
    },
  });
}

// ── Renewals ──────────────────────────────────────────────────────────────────

export function useRenewals() {
  return useQuery({
    queryKey: RENEWALS_KEY,
    queryFn: fetchRenewalPipeline,
  });
}

// ── Amendments ────────────────────────────────────────────────────────────────

export function useAmendments(contractId: string) {
  return useQuery({
    queryKey: ['amendments', contractId],
    queryFn: () => fetchAmendments(contractId),
    enabled: !!contractId,
  });
}

export function useCreateAmendment(contractId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: AmendmentCreatePayload) => createAmendment(contractId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['amendments', contractId] });
      void qc.invalidateQueries({ queryKey: [...CONTRACTS_KEY, contractId] });
    },
  });
}

// ── Signatures ────────────────────────────────────────────────────────────────

export function useSignContract(contractId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: SignatureCreatePayload) => createSignatureRequest(contractId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...CONTRACTS_KEY, contractId] });
    },
  });
}

export function useSignatureCallback(contractId: string, signatureId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: SignatureCallbackPayload) =>
      applySignatureCallback(contractId, signatureId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...CONTRACTS_KEY, contractId] });
    },
  });
}
