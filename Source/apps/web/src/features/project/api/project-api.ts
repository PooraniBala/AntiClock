/**
 * Project API client (PROJ-10)
 * All calls go through apiClient which unwraps the {data, error, meta} envelope.
 */
import apiClient from '../../../lib/apiClient';

// ── Types ─────────────────────────────────────────────────────────────────────

export type ProjectStatus =
  | 'PLANNING'
  | 'ACTIVE'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DELAYED';

export type MilestoneStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'DELAYED';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface Project {
  id: string;
  name: string;
  description?: string | null;
  status: ProjectStatus;
  startDate?: string | null;
  endDate?: string | null;
  budget?: string | null;
  budgetSpent?: string | null;
  healthScore: number;
  accountId?: string | null;
  dealId?: string | null;
  createdAt: string;
  updatedAt: string;
  phases?: Phase[];
  milestones?: Milestone[];
  tasks?: ProjectTask[];
  documents?: ProjectDocument[];
}

export interface Phase {
  id: string;
  name: string;
  order: number;
  startDate?: string | null;
  endDate?: string | null;
  status: MilestoneStatus;
  projectId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  name: string;
  dueDate?: string | null;
  completedAt?: string | null;
  status: MilestoneStatus;
  order: number;
  projectId: string;
  phaseId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectTask {
  id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  effortHours?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  projectId: string;
  assigneeId?: string | null;
  jiraIssueKey?: string | null;
  jiraIssueId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDocument {
  id: string;
  name: string;
  fileUrl: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  version: number;
  projectId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StatusRollup {
  total: number;
  completed: number;
  completionPct: number;
}

export interface StatusReport {
  projectId: string;
  projectName: string;
  status: string;
  healthScore: number;
  startDate?: string | null;
  endDate?: string | null;
  budget?: string | null;
  budgetSpent?: string | null;
  totalMilestones: number;
  completedMilestones: number;
  totalTasks: number;
  completedTasks: number;
  phases: Phase[];
  milestones: Milestone[];
  generatedAt: string;
}

// ── Create/Update payloads ─────────────────────────────────────────────────────

export interface ProjectCreatePayload {
  name: string;
  description?: string;
  status?: ProjectStatus;
  startDate?: string;
  endDate?: string;
  budget?: string;
  accountId?: string;
  dealId?: string;
}

export interface ProjectUpdatePayload {
  name?: string;
  description?: string;
  status?: ProjectStatus;
  startDate?: string;
  endDate?: string;
  budget?: string;
  budgetSpent?: string;
  healthScore?: number;
  accountId?: string;
  dealId?: string;
}

export interface PhaseCreatePayload {
  name: string;
  order: number;
  startDate?: string;
  endDate?: string;
  status?: MilestoneStatus;
}

export interface MilestoneCreatePayload {
  name: string;
  dueDate?: string;
  status?: MilestoneStatus;
  order?: number;
  phaseId?: string;
}

export interface MilestoneUpdatePayload {
  name?: string;
  dueDate?: string;
  completedAt?: string;
  status?: MilestoneStatus;
  order?: number;
  phaseId?: string;
}

export interface ProjectTaskCreatePayload {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  effortHours?: string;
  dueDate?: string;
  assigneeId?: string;
  jiraIssueKey?: string;
}

export interface ProjectTaskUpdatePayload {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  effortHours?: string;
  dueDate?: string;
  assigneeId?: string;
  jiraIssueKey?: string;
  jiraIssueId?: string;
}

export interface DocumentCreatePayload {
  name: string;
  fileUrl: string;
  mimeType?: string;
  sizeBytes?: number;
}

// ── Project API ───────────────────────────────────────────────────────────────

export async function fetchProjects(params?: {
  status?: ProjectStatus;
  account_id?: string;
  skip?: number;
  take?: number;
}): Promise<Project[]> {
  const resp = await apiClient.get<Project[]>('/v1/projects', { params });
  return resp.data;
}

export async function fetchProject(id: string): Promise<Project> {
  const resp = await apiClient.get<Project>(`/v1/projects/${id}`);
  return resp.data;
}

export async function createProject(payload: ProjectCreatePayload): Promise<Project> {
  const resp = await apiClient.post<Project>('/v1/projects', payload);
  return resp.data;
}

export async function updateProject(id: string, payload: ProjectUpdatePayload): Promise<Project> {
  const resp = await apiClient.patch<Project>(`/v1/projects/${id}`, payload);
  return resp.data;
}

export async function deleteProject(id: string): Promise<void> {
  await apiClient.delete(`/v1/projects/${id}`);
}

export async function fetchStatusRollup(projectId: string): Promise<StatusRollup> {
  const resp = await apiClient.get<StatusRollup>(`/v1/projects/${projectId}/status-rollup`);
  return resp.data;
}

export async function fetchStatusReport(projectId: string): Promise<StatusReport> {
  const resp = await apiClient.get<StatusReport>(`/v1/projects/${projectId}/report`);
  return resp.data;
}

// ── Milestones ─────────────────────────────────────────────────────────────────

export async function fetchMilestones(projectId: string): Promise<Milestone[]> {
  const resp = await apiClient.get<Milestone[]>(`/v1/projects/${projectId}/milestones`);
  return resp.data;
}

export async function createMilestone(
  projectId: string,
  payload: MilestoneCreatePayload,
): Promise<Milestone> {
  const resp = await apiClient.post<Milestone>(`/v1/projects/${projectId}/milestones`, payload);
  return resp.data;
}

export async function updateMilestone(
  milestoneId: string,
  payload: MilestoneUpdatePayload,
): Promise<Milestone> {
  const resp = await apiClient.patch<Milestone>(`/v1/projects/milestones/${milestoneId}`, payload);
  return resp.data;
}

export async function deleteMilestone(milestoneId: string): Promise<void> {
  await apiClient.delete(`/v1/projects/milestones/${milestoneId}`);
}

// ── Tasks ─────────────────────────────────────────────────────────────────────

export async function fetchProjectTasks(
  projectId: string,
  params?: { status?: TaskStatus; assignee_id?: string },
): Promise<ProjectTask[]> {
  const resp = await apiClient.get<ProjectTask[]>(`/v1/projects/${projectId}/tasks`, { params });
  return resp.data;
}

export async function createProjectTask(
  projectId: string,
  payload: ProjectTaskCreatePayload,
): Promise<ProjectTask> {
  const resp = await apiClient.post<ProjectTask>(`/v1/projects/${projectId}/tasks`, payload);
  return resp.data;
}

export async function updateProjectTask(
  taskId: string,
  payload: ProjectTaskUpdatePayload,
): Promise<ProjectTask> {
  const resp = await apiClient.patch<ProjectTask>(`/v1/projects/tasks/${taskId}`, payload);
  return resp.data;
}

export async function deleteProjectTask(taskId: string): Promise<void> {
  await apiClient.delete(`/v1/projects/tasks/${taskId}`);
}

export async function pushTaskToJira(taskId: string, jiraProjectKey: string): Promise<unknown> {
  const resp = await apiClient.post<unknown>(
    `/v1/projects/tasks/${taskId}/jira-push`,
    null,
    { params: { jira_project_key: jiraProjectKey } },
  );
  return resp.data;
}

// ── Documents ─────────────────────────────────────────────────────────────────

export async function fetchDocuments(projectId: string): Promise<ProjectDocument[]> {
  const resp = await apiClient.get<ProjectDocument[]>(`/v1/projects/${projectId}/documents`);
  return resp.data;
}

export async function attachDocument(
  projectId: string,
  payload: DocumentCreatePayload,
): Promise<ProjectDocument> {
  const resp = await apiClient.post<ProjectDocument>(
    `/v1/projects/${projectId}/documents`,
    payload,
  );
  return resp.data;
}

export async function deleteDocument(docId: string): Promise<void> {
  await apiClient.delete(`/v1/projects/documents/${docId}`);
}
