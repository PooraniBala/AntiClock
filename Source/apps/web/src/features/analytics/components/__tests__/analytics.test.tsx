/**
 * Frontend tests for Analytics module (ANLY-7, ANLY-8, ANLY-9, ANLY-10, ANLY-11, ANLY-12)
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import React from 'react';

// Mock analytics API
vi.mock('../../api/analytics-api', () => ({
  fetchDashboard: vi.fn().mockResolvedValue({
    role: 'SALES_REP',
    widgets: [
      { id: 'pipeline_summary', title: 'Pipeline Summary', type: 'kpi', data: { total_deals: 5 } },
      { id: 'my_tasks', title: 'My Tasks', type: 'kpi', data: {} },
    ],
  }),
  fetchReports: vi.fn().mockResolvedValue({ reports: ['pipeline_summary', 'lead_funnel'] }),
  fetchPrebuiltReport: vi.fn().mockResolvedValue({
    total_deals: 10,
    total_value: 1000000,
    by_stage: [{ stage: 'PROPOSAL', count: 3, value: 300000 }],
  }),
  runCustomReport: vi.fn().mockResolvedValue({
    columns: ['id', 'status'],
    rows: [{ id: '1', status: 'NEW' }],
    total: 1,
  }),
  exportReport: vi.fn().mockResolvedValue(new Blob(['id,status\n1,NEW'], { type: 'text/csv' })),
  fetchSchedules: vi.fn().mockResolvedValue([]),
  createSchedule: vi.fn().mockResolvedValue({
    id: 'sched-1',
    report_name: 'Test',
    frequency: 'weekly',
    recipients: ['test@example.com'],
    next_run: '2026-07-01T00:00:00Z',
    created_by: 'user1',
  }),
  deleteSchedule: vi.fn().mockResolvedValue(undefined),
}));

// Mock AuthContext
vi.mock('../../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', first_name: 'Test', last_name: 'User', role: 'SALES_REP', email: 't@t.com' },
  }),
}));

function Wrapper({ children }: { children: React.ReactNode }): React.ReactElement {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/analytics']}>
        {children}
      </MemoryRouter>
    </QueryClientProvider>
  );
}

// ── ANLY-7: Hook tests (via component rendering) ──────────────────────────────

describe('ANLY-7: Analytics hooks (via component)', () => {
  it('useDashboard is invoked when RoleDashboardPage renders', async () => {
    const { fetchDashboard } = await import('../../api/analytics-api');
    const { RoleDashboardPage } = await import('../../pages/RoleDashboardPage');
    render(<Wrapper><RoleDashboardPage /></Wrapper>);
    await waitFor(() => {
      expect(fetchDashboard).toHaveBeenCalled();
    });
  });
});

// ── ANLY-8: Analytics Dashboard ───────────────────────────────────────────────

describe('ANLY-8: AnalyticsDashboardPage', () => {
  it('renders chart section headings', async () => {
    const { AnalyticsDashboardPage } = await import('../../pages/AnalyticsDashboardPage');
    render(<Wrapper><AnalyticsDashboardPage /></Wrapper>);
    expect(screen.getByText('Analytics & Reporting')).toBeTruthy();
  });

  it('renders custom report button', async () => {
    const { AnalyticsDashboardPage } = await import('../../pages/AnalyticsDashboardPage');
    render(<Wrapper><AnalyticsDashboardPage /></Wrapper>);
    expect(screen.getByText('+ Custom Report')).toBeTruthy();
  });

  it('renders filter buttons for report types', async () => {
    const { AnalyticsDashboardPage } = await import('../../pages/AnalyticsDashboardPage');
    render(<Wrapper><AnalyticsDashboardPage /></Wrapper>);
    expect(screen.getByText('Pipeline Summary')).toBeTruthy();
  });
});

// ── ANLY-9: Role Dashboard ────────────────────────────────────────────────────

describe('ANLY-9: RoleDashboardPage', () => {
  it('renders role dashboard title', async () => {
    const { RoleDashboardPage } = await import('../../pages/RoleDashboardPage');
    render(<Wrapper><RoleDashboardPage /></Wrapper>);
    expect(screen.getByText(/Good morning/)).toBeTruthy();
  });

  it('shows widgets after load', async () => {
    const { RoleDashboardPage } = await import('../../pages/RoleDashboardPage');
    render(<Wrapper><RoleDashboardPage /></Wrapper>);
    await waitFor(() => {
      expect(screen.getByText('Pipeline Summary')).toBeTruthy();
    });
  });

  it('shows user role in subtitle', async () => {
    const { RoleDashboardPage } = await import('../../pages/RoleDashboardPage');
    render(<Wrapper><RoleDashboardPage /></Wrapper>);
    expect(screen.getByText(/SALES REP dashboard/i)).toBeTruthy();
  });
});

// ── ANLY-10: Custom Report Builder ────────────────────────────────────────────

describe('ANLY-10: CustomReportBuilderPage', () => {
  it('renders entity selector', async () => {
    const { CustomReportBuilderPage } = await import('../../pages/CustomReportBuilderPage');
    render(<Wrapper><CustomReportBuilderPage /></Wrapper>);
    expect(screen.getByText('1. Entity')).toBeTruthy();
  });

  it('renders field selection section', async () => {
    const { CustomReportBuilderPage } = await import('../../pages/CustomReportBuilderPage');
    render(<Wrapper><CustomReportBuilderPage /></Wrapper>);
    expect(screen.getByText('2. Fields')).toBeTruthy();
  });

  it('shows Run Report button', async () => {
    const { CustomReportBuilderPage } = await import('../../pages/CustomReportBuilderPage');
    render(<Wrapper><CustomReportBuilderPage /></Wrapper>);
    expect(screen.getByText('Run Report')).toBeTruthy();
  });

  it('shows export buttons', async () => {
    const { CustomReportBuilderPage } = await import('../../pages/CustomReportBuilderPage');
    render(<Wrapper><CustomReportBuilderPage /></Wrapper>);
    expect(screen.getByText('CSV')).toBeTruthy();
    expect(screen.getByText('EXCEL')).toBeTruthy();
    expect(screen.getByText('PDF')).toBeTruthy();
  });

  it('calls runCustomReport on click', async () => {
    const { runCustomReport } = await import('../../api/analytics-api');
    const { CustomReportBuilderPage } = await import('../../pages/CustomReportBuilderPage');
    render(<Wrapper><CustomReportBuilderPage /></Wrapper>);
    fireEvent.click(screen.getByText('Run Report'));
    await waitFor(() => {
      expect(runCustomReport).toHaveBeenCalled();
    });
  });
});

// ── ANLY-11: Report Scheduling UI ────────────────────────────────────────────

describe('ANLY-11: ReportSchedulePage', () => {
  it('renders schedule form', async () => {
    const { ReportSchedulePage } = await import('../../pages/ReportSchedulePage');
    render(<Wrapper><ReportSchedulePage /></Wrapper>);
    expect(screen.getByText('New Schedule')).toBeTruthy();
  });

  it('shows frequency selector', async () => {
    const { ReportSchedulePage } = await import('../../pages/ReportSchedulePage');
    render(<Wrapper><ReportSchedulePage /></Wrapper>);
    expect(screen.getByText('Daily')).toBeTruthy();
    expect(screen.getByText('Weekly')).toBeTruthy();
    expect(screen.getByText('Monthly')).toBeTruthy();
  });

  it('submits create schedule form', async () => {
    const { createSchedule } = await import('../../api/analytics-api');
    const { ReportSchedulePage } = await import('../../pages/ReportSchedulePage');
    render(<Wrapper><ReportSchedulePage /></Wrapper>);
    fireEvent.change(screen.getByPlaceholderText('e.g. Weekly Pipeline'), {
      target: { value: 'My Report' },
    });
    fireEvent.change(screen.getByPlaceholderText('a@co.com, b@co.com'), {
      target: { value: 'user@example.com' },
    });
    fireEvent.submit(screen.getByText('Create Schedule').closest('form')!);
    await waitFor(() => {
      expect(createSchedule).toHaveBeenCalled();
    });
  });
});

// ── ANLY-12: Drill-down navigation ───────────────────────────────────────────

describe('ANLY-12: ReportDrillDownPage', () => {
  it('renders report title from URL param', async () => {
    const { ReportDrillDownPage } = await import('../../pages/ReportDrillDownPage');
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/analytics/reports/pipeline_summary']}>
          <Routes>
            <Route path="/analytics/reports/:reportName" element={<ReportDrillDownPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText('Pipeline Summary')).toBeTruthy();
  });

  it('renders filter info when filter param present', async () => {
    const { ReportDrillDownPage } = await import('../../pages/ReportDrillDownPage');
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/analytics/reports/pipeline_summary?filter=PROPOSAL']}>
          <Routes>
            <Route path="/analytics/reports/:reportName" element={<ReportDrillDownPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/Filtered by: PROPOSAL/)).toBeTruthy();
  });
});
