/**
 * Contract UI tests (CONTR-8, CONTR-10, CONTR-12).
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeContract(overrides = {}) {
  const now = new Date().toISOString();
  const future = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id: 'ct-1',
    contractNumber: 'CT-00001',
    title: 'Annual Support Agreement',
    status: 'ACTIVE' as const,
    startDate: now,
    endDate: future,
    value: '500000',
    currency: 'INR',
    terms: 'NET 30',
    autoRenew: true,
    renewalNoticeDays: 30,
    accountId: 'acct-1',
    dealId: null,
    createdAt: now,
    updatedAt: now,
    amendments: [],
    signatures: [],
    ...overrides,
  };
}

function wrapper(ui: React.ReactElement): React.ReactElement {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

// ── ContractsTablePage ────────────────────────────────────────────────────────

vi.mock('../../hooks/use-contracts', () => ({
  useContracts: vi.fn(),
  useContract: vi.fn(),
  useCreateContract: vi.fn(),
  useUpdateContract: vi.fn(),
  useDeleteContract: vi.fn(),
  useRenewals: vi.fn(),
  useCreateAmendment: vi.fn(),
  useSignContract: vi.fn(),
  useAmendments: vi.fn(),
  useSignatureCallback: vi.fn(),
}));

import * as hooks from '../../hooks/use-contracts';
import { ContractsTablePage } from '../../pages/ContractsTablePage';
import { ContractDetailPage } from '../../pages/ContractDetailPage';
import { RenewalPipelinePage } from '../../pages/RenewalPipelinePage';

describe('ContractsTablePage', () => {
  beforeEach(() => {
    vi.mocked(hooks.useContracts).mockReturnValue({
      data: [makeContract(), makeContract({ id: 'ct-2', contractNumber: 'CT-00002', title: 'Maintenance SLA', status: 'DRAFT' })],
      isLoading: false,
    } as ReturnType<typeof hooks.useContracts>);
  });

  it('renders contracts table with rows', () => {
    render(wrapper(<ContractsTablePage />));
    expect(screen.getByTestId('contracts-table')).toBeTruthy();
    expect(screen.getByTestId('contract-row-ct-1')).toBeTruthy();
    expect(screen.getByTestId('contract-row-ct-2')).toBeTruthy();
  });

  it('filters by search term', () => {
    render(wrapper(<ContractsTablePage />));
    const searchInput = screen.getByTestId('search-input');
    fireEvent.change(searchInput, { target: { value: 'maintenance' } });
    expect(screen.queryByTestId('contract-row-ct-1')).toBeFalsy();
    expect(screen.getByTestId('contract-row-ct-2')).toBeTruthy();
  });

  it('shows loading spinner', () => {
    vi.mocked(hooks.useContracts).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as ReturnType<typeof hooks.useContracts>);
    render(wrapper(<ContractsTablePage />));
    expect(screen.queryByTestId('contracts-table')).toBeFalsy();
  });

  it('shows empty state when no contracts', () => {
    vi.mocked(hooks.useContracts).mockReturnValue({
      data: [],
      isLoading: false,
    } as ReturnType<typeof hooks.useContracts>);
    render(wrapper(<ContractsTablePage />));
    expect(screen.getByText(/no contracts found/i)).toBeTruthy();
  });
});

// ── ContractDetailPage ────────────────────────────────────────────────────────

describe('ContractDetailPage', () => {
  beforeEach(() => {
    vi.mocked(hooks.useContract).mockReturnValue({
      data: makeContract({
        amendments: [
          {
            id: 'amend-1',
            contractId: 'ct-1',
            title: 'Scope Expansion',
            description: 'Added modules',
            changeDetails: null,
            effectiveDate: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
        signatures: [
          {
            id: 'sig-1',
            contractId: 'ct-1',
            signerName: 'Jane Smith',
            signerEmail: 'jane@client.com',
            status: 'SIGNED',
            signedAt: new Date().toISOString(),
            provider: 'docusign',
            externalId: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      }),
      isLoading: false,
    } as ReturnType<typeof hooks.useContract>);

    vi.mocked(hooks.useSignContract).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof hooks.useSignContract>);

    vi.mocked(hooks.useCreateAmendment).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof hooks.useCreateAmendment>);
  });

  it('renders contract detail with title', () => {
    render(wrapper(<ContractDetailPage />));
    expect(screen.getByText('Annual Support Agreement')).toBeTruthy();
    expect(screen.getByText('CT-00001')).toBeTruthy();
  });

  it('renders timeline for amendments', () => {
    render(wrapper(<ContractDetailPage />));
    expect(screen.getByTestId('amendments-list')).toBeTruthy();
    expect(screen.getByText('Scope Expansion')).toBeTruthy();
  });

  it('shows sign request button', () => {
    render(wrapper(<ContractDetailPage />));
    expect(screen.getByTestId('sign-button')).toBeTruthy();
  });
});

// ── RenewalPipelinePage ───────────────────────────────────────────────────────

describe('RenewalPipelinePage', () => {
  it('renders three buckets', () => {
    vi.mocked(hooks.useRenewals).mockReturnValue({
      data: {
        within_30: [makeContract({ id: 'c30', title: 'Expiring soon' })],
        within_60: [],
        within_90: [makeContract({ id: 'c90', title: 'Expiring later' })],
      },
      isLoading: false,
    } as ReturnType<typeof hooks.useRenewals>);

    render(wrapper(<RenewalPipelinePage />));
    expect(screen.getByTestId('bucket-30')).toBeTruthy();
    expect(screen.getByTestId('bucket-60')).toBeTruthy();
    expect(screen.getByTestId('bucket-90')).toBeTruthy();
    expect(screen.getByTestId('renewal-card-c30')).toBeTruthy();
    expect(screen.getByTestId('renewal-card-c90')).toBeTruthy();
  });

  it('groups contracts correctly into buckets', () => {
    vi.mocked(hooks.useRenewals).mockReturnValue({
      data: {
        within_30: [makeContract({ id: 'c1' }), makeContract({ id: 'c2' })],
        within_60: [makeContract({ id: 'c3' })],
        within_90: [],
      },
      isLoading: false,
    } as ReturnType<typeof hooks.useRenewals>);

    render(wrapper(<RenewalPipelinePage />));
    const bucket30 = screen.getByTestId('bucket-30');
    expect(bucket30.querySelectorAll('[data-testid^="renewal-card"]').length).toBe(2);
  });
});
