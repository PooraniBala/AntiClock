/**
 * TanStack Query hooks for campaigns (CAMP-8).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchCampaigns,
  fetchCampaign,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  fetchSegments,
  createSegment,
  fetchCampaignMetrics,
  ingestMetric,
  fetchROI,
  fetchEvents,
  type CampaignCreatePayload,
  type CampaignUpdatePayload,
  type SegmentCreatePayload,
  type MetricIngestPayload,
  type ListParams,
} from '../api/campaign-api';

const CAMPAIGNS_KEY = ['campaigns'] as const;
const SEGMENTS_KEY = (id: string) => ['campaigns', id, 'segments'] as const;
const METRICS_KEY = (id: string) => ['campaigns', id, 'metrics'] as const;
const ROI_KEY = (id: string) => ['campaigns', id, 'roi'] as const;
const EVENTS_KEY = ['campaigns', 'events'] as const;

export function useCampaigns(params?: ListParams) {
  return useQuery({
    queryKey: [...CAMPAIGNS_KEY, params],
    queryFn: () => fetchCampaigns(params),
  });
}

export function useCampaign(id: string) {
  return useQuery({
    queryKey: [...CAMPAIGNS_KEY, id],
    queryFn: () => fetchCampaign(id),
    enabled: !!id,
  });
}

export function useCreateCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CampaignCreatePayload) => createCampaign(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CAMPAIGNS_KEY });
    },
  });
}

export function useUpdateCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CampaignUpdatePayload }) =>
      updateCampaign(id, payload),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: CAMPAIGNS_KEY });
      void qc.invalidateQueries({ queryKey: [...CAMPAIGNS_KEY, id] });
    },
  });
}

export function useDeleteCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCampaign(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CAMPAIGNS_KEY });
    },
  });
}

export function useSegments(campaignId: string) {
  return useQuery({
    queryKey: SEGMENTS_KEY(campaignId),
    queryFn: () => fetchSegments(campaignId),
    enabled: !!campaignId,
  });
}

export function useCreateSegment(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: SegmentCreatePayload) => createSegment(campaignId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SEGMENTS_KEY(campaignId) });
    },
  });
}

export function useCampaignMetrics(campaignId: string) {
  return useQuery({
    queryKey: METRICS_KEY(campaignId),
    queryFn: () => fetchCampaignMetrics(campaignId),
    enabled: !!campaignId,
  });
}

export function useIngestMetric() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: MetricIngestPayload) => ingestMetric(payload),
    onSuccess: (_data, payload) => {
      void qc.invalidateQueries({ queryKey: METRICS_KEY(payload.campaignId) });
      void qc.invalidateQueries({ queryKey: ROI_KEY(payload.campaignId) });
    },
  });
}

export function useCampaignROI(campaignId: string) {
  return useQuery({
    queryKey: ROI_KEY(campaignId),
    queryFn: () => fetchROI(campaignId),
    enabled: !!campaignId,
  });
}

export function useCampaignEvents(campaignId?: string) {
  return useQuery({
    queryKey: [...EVENTS_KEY, campaignId],
    queryFn: () => fetchEvents(campaignId),
  });
}
