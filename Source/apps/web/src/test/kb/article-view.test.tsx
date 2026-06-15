/**
 * KB-9 tests: ArticleViewPage — rating click + view increment.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../hooks/useHeaderActions', () => ({
  useSetHeaderActions: vi.fn(),
  useHeaderActions: vi.fn(() => ({ setActions: vi.fn() })),
  HeaderActionsContext: { Provider: ({ children }: { children: React.ReactNode }) => children },
}));

const mockMutateAsync = vi.fn().mockResolvedValue({});
const mockMutate = vi.fn();

vi.mock('../../features/kb/hooks/use-kb', () => ({
  useArticle: vi.fn(),
  useRateArticle: vi.fn(),
  useRecordView: vi.fn(),
  useArticles: vi.fn(),
  useKbCategories: vi.fn(),
}));

import * as kbHooks from '../../features/kb/hooks/use-kb';
import { ArticleViewPage } from '../../features/kb/pages/ArticleViewPage';

const mockArticle = {
  id: 'art-1',
  title: 'How to reset password',
  slug: 'how-to-reset-password',
  body: 'Step 1: Go to login page\nStep 2: Click forgot password',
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
};

function renderPage(id = 'art-1') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/kb/${id}`]}>
        <Routes>
          <Route path="/kb/:id" element={<ArticleViewPage />} />
          <Route path="/kb" element={<div>KB List</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('ArticleViewPage', () => {
  beforeEach(() => {
    vi.mocked(kbHooks.useArticle).mockReturnValue({
      data: mockArticle,
      isLoading: false,
      isError: false,
    } as ReturnType<typeof kbHooks.useArticle>);

    vi.mocked(kbHooks.useRateArticle).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof kbHooks.useRateArticle>);

    vi.mocked(kbHooks.useRecordView).mockReturnValue({
      mutate: mockMutate,
    } as unknown as ReturnType<typeof kbHooks.useRecordView>);
  });

  it('renders article title', () => {
    renderPage();
    expect(screen.getByText('How to reset password')).toBeTruthy();
  });

  it('renders article body', () => {
    renderPage();
    expect(screen.getByText(/Step 1: Go to login page/)).toBeTruthy();
  });

  it('shows view count', () => {
    renderPage();
    expect(screen.getByText(/120 views/)).toBeTruthy();
  });

  it('shows helpfulness percentage', () => {
    renderPage();
    // 45/(45+5) = 90%
    expect(screen.getByText(/90% helpful/)).toBeTruthy();
  });

  it('calls recordView on mount', () => {
    renderPage();
    expect(mockMutate).toHaveBeenCalledWith('art-1');
  });

  it('clicking Yes calls rateArticle with helpful=true', async () => {
    renderPage();
    const yesBtn = screen.getByRole('button', { name: /mark article as helpful/i });
    fireEvent.click(yesBtn);
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ articleId: 'art-1', helpful: true })
      );
    });
  });

  it('clicking No calls rateArticle with helpful=false', async () => {
    renderPage();
    const noBtn = screen.getByRole('button', { name: /mark article as not helpful/i });
    fireEvent.click(noBtn);
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ articleId: 'art-1', helpful: false })
      );
    });
  });

  it('shows loading when article is loading', () => {
    vi.mocked(kbHooks.useArticle).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    } as ReturnType<typeof kbHooks.useArticle>);
    renderPage();
    expect(document.querySelector('.loading')).toBeTruthy();
  });
});
