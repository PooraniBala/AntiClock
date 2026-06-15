/**
 * LEAD-11: LeadListPage component tests.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../features/lead/hooks/use-leads', () => ({
  useLeads: vi.fn(),
  useLeadStats: vi.fn(),
  useDeleteLead: vi.fn(),
  useSetHeaderActions: vi.fn(),
}));

// Also mock useSetHeaderActions from hooks
vi.mock('../../hooks/useHeaderActions', () => ({
  useSetHeaderActions: vi.fn(),
  useHeaderActions: vi.fn(() => ({ setActions: vi.fn() })),
  HeaderActionsContext: { Provider: ({ children }: { children: React.ReactNode }) => children },
}));

import * as leadHooks from '../../features/lead/hooks/use-leads';
import { LeadListPage } from '../../features/lead/pages/LeadListPage';

const mockLead = {
  id: 'lead-1',
  first_name: 'Ravi',
  last_name: 'Sharma',
  email: 'ravi@tcs.com',
  phone: '+91-9876543210',
  company: 'TCS',
  job_title: 'CTO',
  source: 'WEBSITE',
  status: 'NEW',
  qualification_stage: 'UNQUALIFIED',
  score: 30,
  estimated_value: null,
  notes: null,
  owner_id: null,
  team_id: null,
  utm_source: null,
  utm_medium: null,
  utm_campaign: null,
  utm_term: null,
  utm_content: null,
  converted_at: null,
  disqualified_reason: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/leads']}>
        <Routes>
          <Route path="/leads" element={<LeadListPage />} />
          <Route path="/leads/new" element={<div>New Lead Form</div>} />
          <Route path="/leads/kanban" element={<div>Kanban</div>} />
          <Route path="/leads/:id" element={<div>Lead Detail</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('LeadListPage', () => {
  beforeEach(() => {
    vi.mocked(leadHooks.useLeads).mockReturnValue({
      data: { items: [mockLead], meta: { total: 1, page: 1, page_size: 20 } },
      isLoading: false,
      isError: false,
    } as ReturnType<typeof leadHooks.useLeads>);

    vi.mocked(leadHooks.useLeadStats).mockReturnValue({
      data: [{ status: 'NEW', count: 1 }],
    } as ReturnType<typeof leadHooks.useLeadStats>);

    vi.mocked(leadHooks.useDeleteLead).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof leadHooks.useDeleteLead>);
  });

  it('renders lead rows', () => {
    renderPage();
    expect(screen.getByText('Ravi Sharma')).toBeTruthy();
    expect(screen.getByText('ravi@tcs.com')).toBeTruthy();
    expect(screen.getByText('TCS')).toBeTruthy();
  });

  it('shows NEW status badge', () => {
    renderPage();
    expect(screen.getByText('NEW')).toBeTruthy();
  });

  it('shows score pill', () => {
    renderPage();
    expect(screen.getByText('30')).toBeTruthy();
  });

  it('shows empty state when no leads', () => {
    vi.mocked(leadHooks.useLeads).mockReturnValue({
      data: { items: [], meta: { total: 0, page: 1, page_size: 20 } },
      isLoading: false,
      isError: false,
    } as ReturnType<typeof leadHooks.useLeads>);
    renderPage();
    expect(screen.getByText(/No leads found/i)).toBeTruthy();
  });

  it('shows loading state', () => {
    vi.mocked(leadHooks.useLeads).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    } as ReturnType<typeof leadHooks.useLeads>);
    renderPage();
    expect(screen.getByText(/Loading leads/i)).toBeTruthy();
  });

  it('filter selects change filters', () => {
    renderPage();
    const statusSelect = screen.getAllByRole('combobox')[0];
    fireEvent.change(statusSelect, { target: { value: 'SQL' } });
    // No crash expected; hook would be called with new filters
  });
});
