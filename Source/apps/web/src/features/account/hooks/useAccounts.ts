import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchAccountsMeta,
  fetchAccount,
  fetchAccount360,
  createAccount,
  updateAccount,
  deleteAccount,
  setAccountTier,
  type CreateAccountPayload,
  type UpdateAccountPayload,
} from '../api/accountApi';

export const ACCOUNT_KEYS = {
  all: ['accounts'] as const,
  list: (params?: Record<string, unknown>) => ['accounts', 'list', params] as const,
  detail: (id: string) => ['accounts', id] as const,
  account360: (id: string) => ['accounts', id, '360'] as const,
};

export function useAccounts(params?: {
  skip?: number;
  take?: number;
  search?: string;
  tier?: string;
}): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: ACCOUNT_KEYS.list(params),
    queryFn: () => fetchAccountsMeta(params),
  });
}

export function useAccount(id: string): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: ACCOUNT_KEYS.detail(id),
    queryFn: () => fetchAccount(id),
    enabled: !!id,
  });
}

export function useAccount360(id: string): ReturnType<typeof useQuery> {
  return useQuery({
    queryKey: ACCOUNT_KEYS.account360(id),
    queryFn: () => fetchAccount360(id),
    enabled: !!id,
  });
}

export function useCreateAccount(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAccountPayload) => createAccount(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ACCOUNT_KEYS.all });
    },
  });
}

export function useUpdateAccount(id: string): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateAccountPayload) => updateAccount(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ACCOUNT_KEYS.all });
      void qc.invalidateQueries({ queryKey: ACCOUNT_KEYS.detail(id) });
    },
  });
}

export function useDeleteAccount(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAccount(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ACCOUNT_KEYS.all });
    },
  });
}

export function useSetAccountTier(): ReturnType<typeof useMutation> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, tier }: { id: string; tier: string }) => setAccountTier(id, tier),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ACCOUNT_KEYS.all });
      void qc.invalidateQueries({ queryKey: ACCOUNT_KEYS.detail(vars.id) });
    },
  });
}
