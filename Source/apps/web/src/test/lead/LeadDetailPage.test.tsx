/**
 * LEAD-14: LeadDetailPage component tests.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../hooks/useHeaderActions', () => ({
  useSetHeaderActions: vi.fn(),
  useHeaderActions: vi.fn(() => ({ setActions: vi.fn() })),
  HeaderActionsContext: { Provider: ({ children }: { children: React.ReactNode }) => children },
}));

vi.mock('../../features/lead/hooks/use-leads', () => ({
  useLead: vi.fn(),
  useLeadScore: vi.fn(),
  useConvertLead: vi.fn(),
}));

import * as leadHooks from '../../features/lead/hooks/use-leads';
import { LeadDetailPage } from '../../features/lead/pages/LeadDetailPage';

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
  score: 75,
  estimated_value: '500000',
  notes: 'High priority lead',
  owner_id: null,
  team_id: null,
  utm_source: 'google',
  utm_medium: 'cpc',
  utm_campaign: 'brand',
  utm_term: null,
  utm_content: null,
  converted_at: null,
  disqualified_reason: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const mockScore = {
  total: 75,
  rules: [
    { rule: 'Website bonus', field: 'source', matched: true, points: 20 },
    { rule: 'CTO title', field: 'jobTitle', matched: true, points: 25 },
  ],
};

function renderDetail(id = 'lead-1') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/leads/${id}`]}>
        <Routes>
          <Route path="/leads/:id" element={<LeadDetailPage />} />
          <Route path="/leads" element={<div>List</div>} />
          <Route path="/leads/:id/edit" element={<div>Edit</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('LeadDetailPage', () => {
  beforeEach(() => {
    vi.mocked(leadHooks.useLead).mockReturnValue({
      data: mockLead,
      isLoading: false,
    } as ReturnType<typeof leadHooks.useLead>);

    vi.mocked(leadHooks.useLeadScore).mockReturnValue({
      data: mockScore,
    } as ReturnType<typeof leadHooks.useLeadScore>);

    vi.mocked(leadHooks.useConvertLead).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof leadHooks.useConvertLead>);
  });

  it('renders lead name', () => {
    renderDetail();
    expect(screen.getByText('Ravi Sharma')).toBeTruthy();
  });

  it('renders score breakdown rules', () => {
    renderDetail();
    expect(screen.getByText('Website bonus')).toBeTruthy();
    expect(screen.getByText('CTO title')).toBeTruthy();
  });

  it('renders score total', () => {
    renderDetail();
    expect(screen.getByText('75')).toBeTruthy();
  });

  it('shows convert button for non-converted lead', () => {
    renderDetail();
    const convertBtns = screen.getAllByText(/Convert/i);
    expect(convertBtns.length).toBeGreaterThan(0);
  });

  it('shows converted badge when lead is converted', () => {
    vi.mocked(leadHooks.useLead).mockReturnValue({
      data: { ...mockLead, status: 'CONVERTED', converted_at: new Date().toISOString() },
      isLoading: false,
    } as ReturnType<typeof leadHooks.useLead>);
    renderDetail();
    expect(screen.getByText('Lead Converted')).toBeTruthy();
  });

  it('shows loading state', () => {
    vi.mocked(leadHooks.useLead).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as ReturnType<typeof leadHooks.useLead>);
    renderDetail();
    expect(screen.getByText(/Loading/i)).toBeTruthy();
  });

  it('renders UTM attribution', () => {
    renderDetail();
    expect(screen.getByText('UTM Attribution')).toBeTruthy();
    expect(screen.getByText('google')).toBeTruthy();
  });
});
