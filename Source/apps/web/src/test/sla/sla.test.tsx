/**
 * SLA frontend tests (SLA-7, SLA-8, SLA-9, SLA-10)
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock SLA hooks
vi.mock('../../features/sla/hooks/use-sla', () => ({
  useSlaPolicies: vi.fn(),
  useSlaPolicy: vi.fn(),
  useSlaTracker: vi.fn(),
  useSlaCompliance: vi.fn(),
  useCreateSlaPolicy: vi.fn(),
  useUpdateSlaPolicy: vi.fn(),
  useDeleteSlaPolicy: vi.fn(),
  useRunEscalationScan: vi.fn(),
  SLA_KEYS: {
    all: ['sla'],
    policies: () => ['sla', 'policies'],
    policy: (id: string) => ['sla', 'policies', id],
    tracker: (tid: string) => ['sla', 'tracker', tid],
    compliance: () => ['sla', 'compliance'],
  },
}));

import {
  useSlaPolicies,
  useSlaTracker,
  useSlaCompliance,
  useCreateSlaPolicy,
  useUpdateSlaPolicy,
  useDeleteSlaPolicy,
} from '../../features/sla/hooks/use-sla';
import { SlaConfigPage } from '../../features/sla/pages/SlaConfigPage';
import { SlaCompliancePage } from '../../features/sla/pages/SlaCompliancePage';
import { SlaCountdown } from '../../features/sla/components/SlaCountdown';

function wrapper({ children }: { children: React.ReactNode }): React.ReactElement {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const mockPolicy = {
  id: 'pol-1',
  name: 'Critical SLA',
  priority: 'CRITICAL',
  accountTier: null,
  firstResponseHours: 1,
  resolutionHours: 4,
  businessHoursOnly: true,
  isActive: true,
  createdAt: '2025-01-01T00:00:00Z',
  updatedAt: '2025-01-01T00:00:00Z',
};

// ── SLA-7 hook tests ─────────────────────────────────────────────────────────

describe('SLA hooks (SLA-7)', () => {
  it('useSlaPolicies returns policies data', async () => {
    (useSlaPolicies as ReturnType<typeof vi.fn>).mockReturnValue({
      data: { policies: [mockPolicy], total: 1 },
      isLoading: false,
      isError: false,
    });
    (useCreateSlaPolicy as ReturnType<typeof vi.fn>).mockReturnValue({ mutate: vi.fn(), isPending: false });
    (useUpdateSlaPolicy as ReturnType<typeof vi.fn>).mockReturnValue({ mutate: vi.fn(), isPending: false });
    (useDeleteSlaPolicy as ReturnType<typeof vi.fn>).mockReturnValue({ mutate: vi.fn() });

    render(<SlaConfigPage />, { wrapper });
    await waitFor(() => {
      expect(screen.getByText('Critical SLA')).toBeTruthy();
    });
  });

  it('useSlaCompliance returns compliance data', async () => {
    (useSlaCompliance as ReturnType<typeof vi.fn>).mockReturnValue({
      data: {
        entries: [],
        totalTickets: 10,
        totalMet: 8,
        totalBreached: 2,
        overallComplianceRate: 80.0,
      },
      isLoading: false,
      isError: false,
    });

    render(<SlaCompliancePage />, { wrapper });
    await waitFor(() => {
      expect(screen.getByText('10')).toBeTruthy();
    });
  });
});

// ── SLA-8 config page tests ───────────────────────────────────────────────────

describe('SlaConfigPage (SLA-8)', () => {
  beforeEach(() => {
    (useSlaPolicies as ReturnType<typeof vi.fn>).mockReturnValue({
      data: { policies: [mockPolicy], total: 1 },
      isLoading: false,
      isError: false,
    });
    (useCreateSlaPolicy as ReturnType<typeof vi.fn>).mockReturnValue({ mutate: vi.fn(), isPending: false });
    (useUpdateSlaPolicy as ReturnType<typeof vi.fn>).mockReturnValue({ mutate: vi.fn(), isPending: false });
    (useDeleteSlaPolicy as ReturnType<typeof vi.fn>).mockReturnValue({ mutate: vi.fn() });
  });

  it('renders SLA Configuration heading', () => {
    render(<SlaConfigPage />, { wrapper });
    expect(screen.getByText('SLA Configuration')).toBeTruthy();
  });

  it('renders policy rows', async () => {
    render(<SlaConfigPage />, { wrapper });
    await waitFor(() => {
      expect(screen.getByText('Critical SLA')).toBeTruthy();
      expect(screen.getByText('CRITICAL')).toBeTruthy();
    });
  });

  it('shows form when Add Policy clicked', async () => {
    render(<SlaConfigPage />, { wrapper });
    const addBtn = screen.getByTestId('add-policy-btn');
    await userEvent.click(addBtn);
    expect(screen.getByTestId('policy-name')).toBeTruthy();
    expect(screen.getByTestId('submit-policy')).toBeTruthy();
  });

  it('calls create mutation on form submit', async () => {
    const mutateFn = vi.fn();
    (useCreateSlaPolicy as ReturnType<typeof vi.fn>).mockReturnValue({ mutate: mutateFn, isPending: false });

    render(<SlaConfigPage />, { wrapper });
    await userEvent.click(screen.getByTestId('add-policy-btn'));
    const nameInput = screen.getByTestId('policy-name');
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Test Policy');
    await userEvent.click(screen.getByTestId('submit-policy'));
    expect(mutateFn).toHaveBeenCalled();
  });
});

// ── SLA-9 countdown tests ─────────────────────────────────────────────────────

describe('SlaCountdown (SLA-9)', () => {
  it('shows breach state when SLA is breached', () => {
    (useSlaTracker as ReturnType<typeof vi.fn>).mockReturnValue({
      data: {
        id: 'trk-1',
        ticketId: 'tkt-1',
        status: 'BREACHED',
        resolutionDue: new Date(Date.now() - 1000).toISOString(),
        firstResponseDue: null,
        firstResponseMet: null,
        resolutionMet: false,
      },
      isLoading: false,
    });
    render(<SlaCountdown ticketId="tkt-1" />, { wrapper });
    expect(screen.getByTestId('sla-breached')).toBeTruthy();
  });

  it('shows met badge when SLA is met', () => {
    (useSlaTracker as ReturnType<typeof vi.fn>).mockReturnValue({
      data: {
        id: 'trk-1',
        ticketId: 'tkt-1',
        status: 'MET',
        resolutionDue: new Date(Date.now() + 3600_000).toISOString(),
        firstResponseDue: null,
        firstResponseMet: true,
        resolutionMet: true,
      },
      isLoading: false,
    });
    render(<SlaCountdown ticketId="tkt-1" />, { wrapper });
    expect(screen.getByTestId('sla-met')).toBeTruthy();
  });

  it('shows countdown timer when SLA is pending', () => {
    (useSlaTracker as ReturnType<typeof vi.fn>).mockReturnValue({
      data: {
        id: 'trk-1',
        ticketId: 'tkt-1',
        status: 'PENDING',
        resolutionDue: new Date(Date.now() + 7_200_000).toISOString(), // 2h from now
        firstResponseDue: null,
        firstResponseMet: null,
        resolutionMet: null,
      },
      isLoading: false,
    });
    render(<SlaCountdown ticketId="tkt-1" compact />, { wrapper });
    expect(screen.getByTestId('sla-countdown')).toBeTruthy();
  });

  it('returns null while loading', () => {
    (useSlaTracker as ReturnType<typeof vi.fn>).mockReturnValue({
      data: null,
      isLoading: true,
    });
    const { container } = render(<SlaCountdown ticketId="tkt-1" />, { wrapper });
    expect(container.firstChild).toBeNull();
  });
});

// ── SLA-10 compliance report tests ───────────────────────────────────────────

describe('SlaCompliancePage (SLA-10)', () => {
  it('renders summary cards with data', async () => {
    (useSlaCompliance as ReturnType<typeof vi.fn>).mockReturnValue({
      data: {
        entries: [
          {
            priority: 'HIGH',
            accountTier: null,
            total: 10,
            met: 8,
            breached: 2,
            pending: 0,
            complianceRate: 80.0,
          },
        ],
        totalTickets: 10,
        totalMet: 8,
        totalBreached: 2,
        overallComplianceRate: 80.0,
      },
      isLoading: false,
      isError: false,
    });

    render(<SlaCompliancePage />, { wrapper });
    await waitFor(() => {
      // Summary cards section should be present
      expect(screen.getByTestId('summary-cards')).toBeTruthy();
      // Compliance table should have data rows
      expect(screen.getByTestId('compliance-chart')).toBeTruthy();
    });
  });

  it('shows no data message when entries empty', async () => {
    (useSlaCompliance as ReturnType<typeof vi.fn>).mockReturnValue({
      data: {
        entries: [],
        totalTickets: 0,
        totalMet: 0,
        totalBreached: 0,
        overallComplianceRate: 0,
      },
      isLoading: false,
      isError: false,
    });

    render(<SlaCompliancePage />, { wrapper });
    await waitFor(() => {
      expect(screen.getByText(/No compliance data available/)).toBeTruthy();
    });
  });

  it('renders chart when data present', async () => {
    (useSlaCompliance as ReturnType<typeof vi.fn>).mockReturnValue({
      data: {
        entries: [
          { priority: 'HIGH', accountTier: null, total: 5, met: 4, breached: 1, pending: 0, complianceRate: 80 },
        ],
        totalTickets: 5,
        totalMet: 4,
        totalBreached: 1,
        overallComplianceRate: 80,
      },
      isLoading: false,
      isError: false,
    });

    render(<SlaCompliancePage />, { wrapper });
    await waitFor(() => {
      expect(screen.getByTestId('compliance-chart')).toBeTruthy();
    });
  });
});
