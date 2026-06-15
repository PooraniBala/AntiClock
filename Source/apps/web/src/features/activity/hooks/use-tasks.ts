/**
 * TanStack Query hooks for tasks (ACTV-7).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchTasks,
  createTask,
  updateTask,
  deleteTask,
  fetchOverdueSummary,
  type TaskCreatePayload,
  type TaskUpdatePayload,
  type TaskStatus,
} from '../api/activity-api';

const TASKS_KEY = ['tasks'] as const;
const OVERDUE_KEY = ['tasks', 'overdue'] as const;

export function useTasks(params?: {
  status?: TaskStatus;
  assignee_id?: string;
  related_to_type?: string;
  related_to_id?: string;
}) {
  return useQuery({
    queryKey: [...TASKS_KEY, params],
    queryFn: () => fetchTasks(params),
  });
}

export function useOverdueSummary() {
  return useQuery({
    queryKey: OVERDUE_KEY,
    queryFn: fetchOverdueSummary,
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: TaskCreatePayload) => createTask(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: TASKS_KEY });
      void qc.invalidateQueries({ queryKey: OVERDUE_KEY });
    },
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: TaskUpdatePayload }) =>
      updateTask(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: TASKS_KEY });
      void qc.invalidateQueries({ queryKey: OVERDUE_KEY });
    },
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTask(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: TASKS_KEY });
    },
  });
}
