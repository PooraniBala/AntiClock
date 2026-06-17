import { useState, useEffect, useCallback } from 'react';
import { leadsApi, PaginatedLeads } from '../services/leads.api';

interface UseLeadsParams {
  stage?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export function useLeads(params: UseLeadsParams = {}) {
  const [data, setData] = useState<PaginatedLeads | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await leadsApi.list(params as Record<string, string | number>);
      setData(result);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message ?? 'Failed to load leads');
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(params)]);

  useEffect(() => { fetch(); }, [fetch]);

  return { data, loading, error, refetch: fetch };
}
