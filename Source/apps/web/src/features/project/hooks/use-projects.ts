/**
 * TanStack Query hooks for Project module (PROJ-10).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchProjects,
  fetchProject,
  createProject,
  updateProject,
  deleteProject,
  fetchStatusRollup,
  fetchStatusReport,
  fetchMilestones,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  fetchProjectTasks,
  createProjectTask,
  updateProjectTask,
  deleteProjectTask,
  pushTaskToJira,
  fetchDocuments,
  attachDocument,
  deleteDocument,
  type ProjectCreatePayload,
  type ProjectUpdatePayload,
  type MilestoneCreatePayload,
  type MilestoneUpdatePayload,
  type ProjectTaskCreatePayload,
  type ProjectTaskUpdatePayload,
  type DocumentCreatePayload,
  type ProjectStatus,
  type TaskStatus,
} from '../api/project-api';

const PROJECTS_KEY = ['projects'] as const;

// ── Projects ──────────────────────────────────────────────────────────────────

export function useProjects(params?: { status?: ProjectStatus; account_id?: string }) {
  return useQuery({
    queryKey: [...PROJECTS_KEY, params],
    queryFn: () => fetchProjects(params),
  });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: [...PROJECTS_KEY, id],
    queryFn: () => fetchProject(id),
    enabled: !!id,
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ProjectCreatePayload) => createProject(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: PROJECTS_KEY });
    },
  });
}

export function useUpdateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ProjectUpdatePayload }) =>
      updateProject(id, payload),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: PROJECTS_KEY });
      void qc.invalidateQueries({ queryKey: [...PROJECTS_KEY, id] });
    },
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteProject(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: PROJECTS_KEY });
    },
  });
}

export function useStatusRollup(projectId: string) {
  return useQuery({
    queryKey: ['project-rollup', projectId],
    queryFn: () => fetchStatusRollup(projectId),
    enabled: !!projectId,
  });
}

export function useStatusReport(projectId: string) {
  return useQuery({
    queryKey: ['project-report', projectId],
    queryFn: () => fetchStatusReport(projectId),
    enabled: !!projectId,
  });
}

// ── Milestones ────────────────────────────────────────────────────────────────

export function useMilestones(projectId: string) {
  return useQuery({
    queryKey: ['milestones', projectId],
    queryFn: () => fetchMilestones(projectId),
    enabled: !!projectId,
  });
}

export function useCreateMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: MilestoneCreatePayload) => createMilestone(projectId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['milestones', projectId] });
      void qc.invalidateQueries({ queryKey: [...PROJECTS_KEY, projectId] });
    },
  });
}

export function useUpdateMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: MilestoneUpdatePayload }) =>
      updateMilestone(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['milestones', projectId] });
      void qc.invalidateQueries({ queryKey: [...PROJECTS_KEY, projectId] });
    },
  });
}

export function useDeleteMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteMilestone(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['milestones', projectId] });
      void qc.invalidateQueries({ queryKey: [...PROJECTS_KEY, projectId] });
    },
  });
}

// ── Project Tasks ─────────────────────────────────────────────────────────────

export function useProjectTasks(projectId: string, params?: { status?: TaskStatus }) {
  return useQuery({
    queryKey: ['project-tasks', projectId, params],
    queryFn: () => fetchProjectTasks(projectId, params),
    enabled: !!projectId,
  });
}

export function useCreateProjectTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ProjectTaskCreatePayload) => createProjectTask(projectId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['project-tasks', projectId] });
      void qc.invalidateQueries({ queryKey: [...PROJECTS_KEY, projectId] });
    },
  });
}

export function useUpdateProjectTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ProjectTaskUpdatePayload }) =>
      updateProjectTask(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['project-tasks', projectId] });
      void qc.invalidateQueries({ queryKey: [...PROJECTS_KEY, projectId] });
    },
  });
}

export function useDeleteProjectTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteProjectTask(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['project-tasks', projectId] });
    },
  });
}

// ── Jira Sync ─────────────────────────────────────────────────────────────────

export function useJiraSync(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, jiraProjectKey }: { taskId: string; jiraProjectKey: string }) =>
      pushTaskToJira(taskId, jiraProjectKey),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['project-tasks', projectId] });
    },
  });
}

// ── Documents ─────────────────────────────────────────────────────────────────

export function useDocuments(projectId: string) {
  return useQuery({
    queryKey: ['project-documents', projectId],
    queryFn: () => fetchDocuments(projectId),
    enabled: !!projectId,
  });
}

export function useAttachDocument(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: DocumentCreatePayload) => attachDocument(projectId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['project-documents', projectId] });
      void qc.invalidateQueries({ queryKey: [...PROJECTS_KEY, projectId] });
    },
  });
}

export function useDeleteDocument(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteDocument(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['project-documents', projectId] });
    },
  });
}
