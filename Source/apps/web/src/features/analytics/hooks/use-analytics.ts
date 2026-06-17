/**
 * TanStack Query hooks for Analytics & Reporting (ANLY-7).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchDashboard,
  fetchReports,
  fetchPrebuiltReport,
  runCustomReport,
  exportReport,
  fetchSchedules,
  createSchedule,
  deleteSchedule,
  type ReportDefinition,
  type ScheduledReportCreate,
  type ReportFormat,
} from '../api/analytics-api';

const DASHBOARD_KEY = ['analytics', 'dashboard'] as const;
const REPORTS_KEY = ['analytics', 'reports'] as const;
const SCHEDULES_KEY = ['analytics', 'schedules'] as const;

export function useDashboard(role?: string) {
  return useQuery({
    queryKey: [...DASHBOARD_KEY, role],
    queryFn: () => fetchDashboard(role),
  });
}

export function useReports() {
  return useQuery({
    queryKey: REPORTS_KEY,
    queryFn: fetchReports,
  });
}

export function useReport(reportName: string) {
  return useQuery({
    queryKey: [...REPORTS_KEY, reportName],
    queryFn: () => fetchPrebuiltReport(reportName),
    enabled: !!reportName,
  });
}

export function useRunReport() {
  return useMutation({
    mutationFn: (definition: ReportDefinition) => runCustomReport(definition),
  });
}

export function useExportReport() {
  return useMutation({
    mutationFn: ({ definition, fmt }: { definition: ReportDefinition; fmt: ReportFormat }) =>
      exportReport(definition, fmt),
  });
}

export function useSchedules() {
  return useQuery({
    queryKey: SCHEDULES_KEY,
    queryFn: fetchSchedules,
  });
}

export function useCreateSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ScheduledReportCreate) => createSchedule(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SCHEDULES_KEY });
    },
  });
}

export function useDeleteSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteSchedule(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SCHEDULES_KEY });
    },
  });
}
