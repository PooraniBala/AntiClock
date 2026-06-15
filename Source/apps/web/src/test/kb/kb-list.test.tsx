/**
 * KB-7 tests: KbListPage — filter + render behavior.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../hooks/useHeaderActions', () => ({
  useSetHeaderActions: vi.fn(),
  useHeaderActions: vi.fn(() => ({ setActions: vi.fn() })),
  HeaderActionsContext: { Provider: ({ children }: { children: React.ReactNode }) => children },
}));

vi.mock('../../features/kb/hooks/use-kb', () => ({
  useArticles: vi.fn(),
  useKbCategories: vi.fn(),
  useRateArticle: vi.fn(),
  useRecordView: vi.fn(),
  useCreateArticle: vi.fn(),
  useUpdateArticle: vi.fn(),
  useDeleteArticle: vi.fn(),
  useArticle: vi.fn(),
  useKbSuggest: vi.fn(),
}));

import * as kbHooks from '../../features/kb/hooks/use-kb';
import { KbListPage } from '../../features/kb/pages/KbListPage';

const mockArticles = [
  {
    id: 'art-1',
    title: 'How to reset password',
    slug: 'how-to-reset-password',
    body: 'Step 1...',
    excerpt: 'Reset your password easily',
    isPublished: true,
    views: 120,
    helpfulYes: 45,
    helpfulNo: 5,
    tags: ['password', 'account'],
    categoryId: 'cat-1',
    publishedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'art-2',
    title: 'VPN Setup Guide',
    slug: 'vpn-setup',
    body: 'Connect to VPN...',
    excerpt: 'Setup VPN on your device',
    isPublished: false,
    views: 30,
    helpfulYes: 10,
    helpfulNo: 2,
    tags: ['vpn', 'network'],
    categoryId: null,
    publishedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockCategories = [
  { id: 'cat-1', name: 'Account', slug: 'account', description: null, parentId: null, order: 0, createdAt: '', updatedAt: '' },
];

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/kb']}>
        <Routes>
          <Route path="/kb" element={<KbListPage />} />
          <Route path="/kb/new" element={<div>New Article Page</div>} />
          <Route path="/kb/:id" element={<div>Article View</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('KbListPage', () => {
  beforeEach(() => {
    vi.mocked(kbHooks.useArticles).mockReturnValue({
      data: { items: mockArticles, total: 2 },
      isLoading: false,
      isError: false,
    } as ReturnType<typeof kbHooks.useArticles>);

    vi.mocked(kbHooks.useKbCategories).mockReturnValue({
      data: mockCategories,
      isLoading: false,
      isError: false,
    } as ReturnType<typeof kbHooks.useKbCategories>);
  });

  it('renders article titles', () => {
    renderPage();
    expect(screen.getByText('How to reset password')).toBeTruthy();
    expect(screen.getByText('VPN Setup Guide')).toBeTruthy();
  });

  it('renders category filter button', () => {
    renderPage();
    expect(screen.getByText('Account')).toBeTruthy();
  });

  it('renders KPI counts', () => {
    renderPage();
    // Total articles = 2
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('shows loading spinner when loading', () => {
    vi.mocked(kbHooks.useArticles).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    } as ReturnType<typeof kbHooks.useArticles>);
    renderPage();
    expect(document.querySelector('.loading')).toBeTruthy();
  });

  it('shows error message on error', () => {
    vi.mocked(kbHooks.useArticles).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    } as ReturnType<typeof kbHooks.useArticles>);
    renderPage();
    expect(screen.getByText(/Failed to load articles/i)).toBeTruthy();
  });

  it('shows empty state when no articles', () => {
    vi.mocked(kbHooks.useArticles).mockReturnValue({
      data: { items: [], total: 0 },
      isLoading: false,
      isError: false,
    } as ReturnType<typeof kbHooks.useArticles>);
    renderPage();
    expect(screen.getByText(/No articles found/i)).toBeTruthy();
  });
});
