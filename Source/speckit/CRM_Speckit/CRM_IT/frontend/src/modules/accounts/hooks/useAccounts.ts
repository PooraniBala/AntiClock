import { useState, useCallback } from 'react';
import { listAccounts, AccountSummary, ListAccountsQuery } from '../services/accounts.api';

interface UseAccountsState {
  accounts: AccountSummary[];
  total: number;
  page: number;
  loading: boolean;
  error: string | null;
}

export function useAccounts(token: string) {
  const [state, setState] = useState<UseAccountsState>({
    accounts: [],
    total: 0,
    page: 1,
    loading: false,
    error: null,
  });

  const fetchAccounts = useCallback(async (query: ListAccountsQuery = {}) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const result = await listAccounts(query, token);
      setState((s) => ({
        ...s,
        accounts: result.data,
        total: result.total,
        page: result.page,
        loading: false,
      }));
    } catch (err: unknown) {
      const msg = err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : 'Failed to load accounts';
      setState((s) => ({ ...s, loading: false, error: msg }));
    }
  }, [token]);

  return { ...state, fetchAccounts };
}
