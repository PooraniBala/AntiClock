/**
 * React Query hooks for Integration module — INTG-11
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { integrationApi, ConnectPayload } from '../api/integration-api';

const QUERY_KEY = ['integrations'];

export function useIntegrations() {
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: integrationApi.listConnections,
  });
}

export function useIntegrationStatus(provider: string) {
  return useQuery({
    queryKey: [...QUERY_KEY, provider],
    queryFn: () => integrationApi.getStatus(provider),
    enabled: Boolean(provider),
  });
}

export function useConnectIntegration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ConnectPayload) => integrationApi.connect(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}

export function useDisconnectIntegration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (provider: string) => integrationApi.disconnect(provider),
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}
