import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../features/account/hooks/useAccounts', () => ({
  useAccount: vi.fn(),
  useAccount360: vi.fn(),
  useUpdateAccount: vi.fn(),
}));

vi.mock('../../features/account/api/accountApi', async (importOriginal) => {
  const orig = await importOriginal<typeof import('../../features/account/api/accountApi')>();
  return {
    ...orig,
    recomputeHealthScore: vi.fn().mockResolvedValue({}),
  };
});

import { useAccount, useAccount360, useUpdateAccount } from '../../features/account/hooks/useAccounts';
import { Account360Page } from '../../features/account/pages/Account360Page';

const mockAccount = {
  id: 'acc-1',
  name: 'Infosys Ltd',
  industry: 'IT Services',
  tier: 'STRATEGIC',
  healthScore: 82,
  website: 'https://infosys.com',
  phone: '+91 80 1234 5678',
  email: 'contact@infosys.com',
  annualRevenue: null,
  employeeCount: null,
  notes: null,
  parentId: null,
  address: null,
  createdAt: '2025-01-01T00:00:00Z',
  updatedAt: '2025-01-01T00:00:00Z',
};

const mock360 = {
  account: mockAccount,
  contacts: [
    { id: 'c1', firstName: 'Ravi', lastName: 'Kumar', email: 'ravi@infosys.com', phone: null, isPrimary: true },
  ],
  deals: [
    { id: 'd1', title: 'CRM Deal', value: '1000000', status: 'OPEN', closeDate: null },
  ],
  tickets: [],
  contracts: [
    { id: 'ct1', number: 'CTR-001', status: 'ACTIVE', startDate: '2025-01-01T00:00:00Z', endDate: '2026-01-01T00:00:00Z' },
  ],
  activities: [],
};

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/accounts/acc-1']}>
        <Routes>
          <Route path="/accounts/:id" element={<Account360Page />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Account360Page', () => {
  beforeEach(() => {
    vi.mocked(useAccount).mockReturnValue({
      data: mockAccount,
      isLoading: false,
      isError: false,
    } as ReturnType<typeof useAccount>);

    vi.mocked(useAccount360).mockReturnValue({
      data: mock360,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as ReturnType<typeof useAccount360>);

    vi.mocked(useUpdateAccount).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useUpdateAccount>);
  });

  it('renders account name', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Infosys Ltd')).toBeTruthy();
    });
  });

  it('renders health score', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId('health-score')).toBeTruthy();
      expect(screen.getByText('82')).toBeTruthy();
    });
  });

  it('renders tabs', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId('tab-contacts')).toBeTruthy();
      expect(screen.getByTestId('tab-deals')).toBeTruthy();
      expect(screen.getByTestId('tab-tickets')).toBeTruthy();
      expect(screen.getByTestId('tab-contracts')).toBeTruthy();
      expect(screen.getByTestId('tab-activities')).toBeTruthy();
    });
  });

  it('renders contacts tab by default', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Ravi Kumar')).toBeTruthy();
    });
  });

  it('shows loading spinner when loading', () => {
    vi.mocked(useAccount).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as ReturnType<typeof useAccount>);
    vi.mocked(useAccount360).mockReturnValue({
      data: undefined,
      isLoading: true,
      refetch: vi.fn(),
    } as ReturnType<typeof useAccount360>);
    renderPage();
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('renders account profile section', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId('account-profile')).toBeTruthy();
    });
  });
});
