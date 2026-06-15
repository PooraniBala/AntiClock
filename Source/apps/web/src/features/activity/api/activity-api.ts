/**
 * Activity & Task API client (ACTV-7)
 * All calls go through apiClient which unwraps the {data, error, meta} envelope.
 */
import apiClient from '../../../lib/apiClient';

// ── Types ──────────────────────────────────────────────────────────────────

export type ActivityType = 'CALL' | 'EMAIL' | 'MEETING' | 'DEMO' | 'FOLLOW_UP' | 'NOTE' | 'TASK' | 'OTHER';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface Activity {
  id: string;
  type: ActivityType;
  subject: string;
  body?: string | null;
  occurredAt: string;
  durationMins?: number | null;
  relatedToType?: string | null;
  relatedToId?: string | null;
  createdById?: string | null;
  leadId?: string | null;
  dealId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  id: string;
  remindAt: string;
  sent: boolean;
  message?: string | null;
  taskId: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string | null;
  completedAt?: string | null;
  relatedToType?: string | null;
  relatedToId?: string | null;
  assigneeId?: string | null;
  createdAt: string;
  updatedAt: string;
  reminders: Reminder[];
}

export interface CalendarEvent {
  id: string;
  kind: 'activity' | 'task';
  title: string;
  start: string;
  end?: string | null;
  type?: string | null;
  status?: string | null;
  priority?: string | null;
}

export interface OverdueSummary {
  overdue_count: number;
  tasks: Task[];
}

export interface ActivityCreatePayload {
  type: ActivityType;
  subject: string;
  body?: string;
  occurredAt?: string;
  durationMins?: number;
  relatedToType?: string;
  relatedToId?: string;
  leadId?: string;
  dealId?: string;
}

export interface TaskCreatePayload {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string;
  assigneeId?: string;
  relatedToType?: string;
  relatedToId?: string;
  reminders?: { remindAt: string; message?: string }[];
}

export interface TaskUpdatePayload {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string;
  assigneeId?: string;
}

// ── Activity API ──────────────────────────────────────────────────────────

export async function logActivity(payload: ActivityCreatePayload): Promise<Activity> {
  const resp = await apiClient.post<Activity>('/v1/activities', payload);
  return resp.data;
}

export async function fetchActivities(params?: {
  related_to_type?: string;
  related_to_id?: string;
  lead_id?: string;
  deal_id?: string;
  skip?: number;
  take?: number;
}): Promise<Activity[]> {
  const resp = await apiClient.get<Activity[]>('/v1/activities', { params });
  return resp.data;
}

export async function fetchActivity(id: string): Promise<Activity> {
  const resp = await apiClient.get<Activity>(`/v1/activities/${id}`);
  return resp.data;
}

export async function updateActivity(id: string, payload: Partial<ActivityCreatePayload>): Promise<Activity> {
  const resp = await apiClient.patch<Activity>(`/v1/activities/${id}`, payload);
  return resp.data;
}

export async function deleteActivity(id: string): Promise<void> {
  await apiClient.delete(`/v1/activities/${id}`);
}

// ── Task API ──────────────────────────────────────────────────────────────

export async function createTask(payload: TaskCreatePayload): Promise<Task> {
  const resp = await apiClient.post<Task>('/v1/tasks', payload);
  return resp.data;
}

export async function fetchTasks(params?: {
  status?: TaskStatus;
  assignee_id?: string;
  related_to_type?: string;
  related_to_id?: string;
  skip?: number;
  take?: number;
}): Promise<Task[]> {
  const resp = await apiClient.get<Task[]>('/v1/tasks', { params });
  return resp.data;
}

export async function fetchTask(id: string): Promise<Task> {
  const resp = await apiClient.get<Task>(`/v1/tasks/${id}`);
  return resp.data;
}

export async function updateTask(id: string, payload: TaskUpdatePayload): Promise<Task> {
  const resp = await apiClient.patch<Task>(`/v1/tasks/${id}`, payload);
  return resp.data;
}

export async function deleteTask(id: string): Promise<void> {
  await apiClient.delete(`/v1/tasks/${id}`);
}

// ── Calendar API ──────────────────────────────────────────────────────────

export async function fetchCalendarFeed(start: string, end: string): Promise<CalendarEvent[]> {
  const resp = await apiClient.get<CalendarEvent[]>('/v1/activities/calendar', {
    params: { start, end },
  });
  return resp.data;
}

// ── Overdue API ───────────────────────────────────────────────────────────

export async function fetchOverdueSummary(): Promise<OverdueSummary> {
  const resp = await apiClient.get<OverdueSummary>('/v1/activities/overdue');
  return resp.data;
}
