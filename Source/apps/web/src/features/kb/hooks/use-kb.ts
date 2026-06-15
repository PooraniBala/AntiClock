/**
 * KB React Query hooks (KB-6).
 * useArticles / useArticle / useKbSuggest / useRateArticle
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as kbApi from '../api/kb-api';

// ── Keys ──────────────────────────────────────────────────────────────────────

export const KB_KEYS = {
  categories: ['kb', 'categories'] as const,
  articles: (params?: object) => ['kb', 'articles', params] as const,
  article: (id: string) => ['kb', 'articles', id] as const,
  suggest: (subject: string, categoryId?: string) =>
    ['kb', 'suggest', subject, categoryId] as const,
};

// ── Categories ────────────────────────────────────────────────────────────────

export function useKbCategories() {
  return useQuery({
    queryKey: KB_KEYS.categories,
    queryFn: () => kbApi.fetchCategories(),
  });
}

// ── Articles ──────────────────────────────────────────────────────────────────

export function useArticles(params?: {
  page?: number;
  page_size?: number;
  category_id?: string;
  published_only?: boolean;
  search?: string;
}) {
  return useQuery({
    queryKey: KB_KEYS.articles(params),
    queryFn: () => kbApi.fetchArticles(params),
  });
}

export function useArticle(articleId: string) {
  return useQuery({
    queryKey: KB_KEYS.article(articleId),
    queryFn: () => kbApi.fetchArticle(articleId),
    enabled: !!articleId,
  });
}

// ── Suggestion ────────────────────────────────────────────────────────────────

export function useKbSuggest(subject: string, categoryId?: string) {
  return useQuery({
    queryKey: KB_KEYS.suggest(subject, categoryId),
    queryFn: () => kbApi.fetchSuggestions(subject, categoryId),
    enabled: subject.trim().length > 2,
  });
}

// ── Mutations ─────────────────────────────────────────────────────────────────

export function useCreateArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: kbApi.createArticle,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kb', 'articles'] });
    },
  });
}

export function useUpdateArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof kbApi.updateArticle>[1];
    }) => kbApi.updateArticle(id, payload),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: KB_KEYS.article(vars.id) });
      qc.invalidateQueries({ queryKey: ['kb', 'articles'] });
    },
  });
}

export function useDeleteArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => kbApi.deleteArticle(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kb', 'articles'] });
    },
  });
}

export function useRateArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      articleId,
      helpful,
      feedback,
    }: {
      articleId: string;
      helpful: boolean;
      feedback?: string;
    }) => kbApi.rateArticle(articleId, helpful, feedback),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: KB_KEYS.article(vars.articleId) });
    },
  });
}

export function useRecordView() {
  return useMutation({
    mutationFn: (articleId: string) => kbApi.recordView(articleId),
  });
}
