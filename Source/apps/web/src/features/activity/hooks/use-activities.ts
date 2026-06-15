/**
 * TanStack Query hooks for activities (ACTV-7).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchActivities,
  logActivity,
  deleteActivity,
  updateActivity,
  type ActivityCreatePayload,
} from '../api/activity-api';

const ACTIVITIES_KEY = ['activities'] as const;

export function useActivities(params?: Parameters<typeof fetchActivities>[0]) {
  return useQuery({
    queryKey: [...ACTIVITIES_KEY, params],
    queryFn: () => fetchActivities(params),
  });
}

export function useLogActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ActivityCreatePayload) => logActivity(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ACTIVITIES_KEY });
    },
  });
}

export function useUpdateActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<ActivityCreatePayload> }) =>
      updateActivity(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ACTIVITIES_KEY });
    },
  });
}

export function useDeleteActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteActivity(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ACTIVITIES_KEY });
    },
  });
}
