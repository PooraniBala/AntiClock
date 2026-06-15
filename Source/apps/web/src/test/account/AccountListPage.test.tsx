import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock account hooks
vi.mock('../../features/account/hooks/useAccounts', () => ({
  useAccounts: vi.fn(),
  useDeleteAccount: vi.fn(),
}));

import { useAccounts, useDeleteAccount } from '../../features/account/hooks/useAccounts';
import { AccountListPage } from '../../features/account/pages/AccountListPage';

const mockAccounts = [
  {
    id: 'acc-1',
    name: 'Infosys Ltd',
    industry: 'IT Services',
    website: null,
    phone: null,
    email: null,
    address: null,
    tier: 'STRATEGIC',
    annualRevenue: null,
    employeeCount: null,
    healthScore: 80,
    notes: null,
    parentId: null,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
  },
  {
    id: 'acc-2',
    name: 'Wipro Ltd',
    industry: 'IT Services',
    website: null,
    phone: null,
    email: null,
    address: null,
    tier: 'ENTERPRISE',
    annualRevenue: null,
    employeeCount: null,
    healthScore: 60,
    notes: null,
    parentId: null,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
  },
];

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AccountListPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AccountListPage', () => {
  beforeEach(() => {
    vi.mocked(useAccounts).mockReturnValue({
      data: { accounts: mockAccounts, total: 2 },
      isLoading: false,
      isError: false,
    } as ReturnType<typeof useAccounts>);

    vi.mocked(useDeleteAccount).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useDeleteAccount>);
  });

  it('renders account cards', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Infosys Ltd')).toBeTruthy();
      expect(screen.getByText('Wipro Ltd')).toBeTruthy();
    });
  });

  it('renders total count in header', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('2 accounts')).toBeTruthy();
    });
  });

  it('renders search input', () => {
    renderPage();
    expect(screen.getByTestId('search-input')).toBeTruthy();
  });

  it('renders tier filter', () => {
    renderPage();
    expect(screen.getByTestId('tier-filter')).toBeTruthy();
  });

  it('renders Add Account button', () => {
    renderPage();
    expect(screen.getByTestId('add-account-btn')).toBeTruthy();
  });

  it('shows loading spinner when loading', () => {
    vi.mocked(useAccounts).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    } as ReturnType<typeof useAccounts>);
    renderPage();
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('shows error message on error', () => {
    vi.mocked(useAccounts).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    } as ReturnType<typeof useAccounts>);
    renderPage();
    expect(screen.getByText('Failed to load accounts.')).toBeTruthy();
  });

  it('shows empty state when no accounts', () => {
    vi.mocked(useAccounts).mockReturnValue({
      data: { accounts: [], total: 0 },
      isLoading: false,
      isError: false,
    } as ReturnType<typeof useAccounts>);
    renderPage();
    expect(screen.getByText('No accounts found')).toBeTruthy();
  });
});
