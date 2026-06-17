/**
 * Analytics API client (ANLY-7)
 */
import apiClient from '../../../lib/apiClient';

// ── Types ─────────────────────────────────────────────────────────────────────

export type AggFunc = 'count' | 'sum' | 'avg' | 'min' | 'max';
export type ScheduleFrequency = 'daily' | 'weekly' | 'monthly';
export type ReportFormat = 'csv' | 'excel' | 'pdf';

export interface DashboardWidget {
  id: string;
  title: string;
  type: string;
  data: unknown;
}

export interface DashboardData {
  role: string;
  widgets: DashboardWidget[];
}

export interface ReportFilter {
  field: string;
  operator: string;
  value: unknown;
}

export interface ReportMetric {
  field: string;
  func: AggFunc;
}

export interface ReportDefinition {
  entity: string;
  fields: string[];
  filters?: ReportFilter[];
  group_by?: string[];
  metrics?: ReportMetric[];
  limit?: number;
}

export interface ReportResult {
  columns: string[];
  rows: Record<string, unknown>[];
  total: number;
}

export interface ScheduledReport {
  id: string;
  report_name: string;
  frequency: ScheduleFrequency;
  recipients: string[];
  next_run: string | null;
  created_by: string;
}

export interface ScheduledReportCreate {
  report_name: string;
  definition: ReportDefinition;
  frequency: ScheduleFrequency;
  recipients: string[];
}

// ── API calls ─────────────────────────────────────────────────────────────────

export async function fetchDashboard(role?: string): Promise<DashboardData> {
  const params = role ? { role } : {};
  const res = await apiClient.get<{ data: DashboardData }>('/api/v1/analytics/dashboard', { params });
  return res.data.data;
}

export async function fetchReports(): Promise<{ reports: string[] }> {
  const res = await apiClient.get<{ data: { reports: string[] } }>('/api/v1/analytics/reports');
  return res.data.data;
}

export async function fetchPrebuiltReport(reportName: string): Promise<unknown> {
  const res = await apiClient.get<{ data: unknown }>(`/api/v1/analytics/reports/${reportName}`);
  return res.data.data;
}

export async function runCustomReport(definition: ReportDefinition): Promise<ReportResult> {
  const res = await apiClient.post<{ data: ReportResult }>('/api/v1/analytics/reports/run', {
    definition,
  });
  return res.data.data;
}

export async function exportReport(
  definition: ReportDefinition,
  fmt: ReportFormat,
): Promise<Blob> {
  const res = await apiClient.post<Blob>(
    `/api/v1/analytics/reports/run/export?fmt=${fmt}`,
    { definition },
    { responseType: 'blob' },
  );
  return res.data;
}

export async function fetchSchedules(): Promise<ScheduledReport[]> {
  const res = await apiClient.get<{ data: ScheduledReport[] }>('/api/v1/analytics/schedules');
  return res.data.data;
}

export async function createSchedule(payload: ScheduledReportCreate): Promise<ScheduledReport> {
  const res = await apiClient.post<{ data: ScheduledReport }>('/api/v1/analytics/schedules', payload);
  return res.data.data;
}

export async function deleteSchedule(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/analytics/schedules/${id}`);
}
