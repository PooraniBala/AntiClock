/**
 * KB API client (KB-6)
 * All routes: /api/v1/kb/...
 */
import apiClient from '../../../lib/apiClient';

export interface KbCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Article {
  id: string;
  title: string;
  slug: string;
  body: string;
  excerpt: string | null;
  isPublished: boolean;
  views: number;
  helpfulYes: number;
  helpfulNo: number;
  tags: string[];
  categoryId: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ArticleRating {
  id: string;
  articleId: string;
  helpful: boolean;
  feedback: string | null;
  createdAt: string;
}

export interface SuggestResult {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  score: number;
}

export interface ArticlesListMeta {
  total: number;
  page: number;
  page_size: number;
}

export interface ArticlesListResponse {
  items: Article[];
  meta: ArticlesListMeta;
}

// ── Categories ────────────────────────────────────────────────────────────────

export async function fetchCategories(): Promise<KbCategory[]> {
  const resp = await apiClient.get<KbCategory[]>('/v1/kb/categories');
  return resp.data as unknown as KbCategory[];
}

export async function createCategory(payload: {
  name: string;
  slug: string;
  description?: string;
  parentId?: string;
  order?: number;
}): Promise<KbCategory> {
  const resp = await apiClient.post<KbCategory>('/v1/kb/categories', payload);
  return resp.data as unknown as KbCategory;
}

// ── Articles ──────────────────────────────────────────────────────────────────

export async function fetchArticles(params?: {
  page?: number;
  page_size?: number;
  category_id?: string;
  published_only?: boolean;
  search?: string;
  tags?: string[];
}): Promise<{ items: Article[]; total: number }> {
  const resp = await apiClient.get<Article[]>('/v1/kb/articles', { params });
  return {
    items: resp.data as unknown as Article[],
    total: (resp as unknown as { meta: ArticlesListMeta }).meta?.total ?? 0,
  };
}

export async function fetchArticle(articleId: string): Promise<Article> {
  const resp = await apiClient.get<Article>(`/v1/kb/articles/${articleId}`);
  return resp.data as unknown as Article;
}

export async function createArticle(payload: {
  title: string;
  slug: string;
  body: string;
  excerpt?: string;
  isPublished?: boolean;
  tags?: string[];
  categoryId?: string;
}): Promise<Article> {
  const resp = await apiClient.post<Article>('/v1/kb/articles', payload);
  return resp.data as unknown as Article;
}

export async function updateArticle(
  articleId: string,
  payload: Partial<{
    title: string;
    body: string;
    excerpt: string;
    isPublished: boolean;
    tags: string[];
    categoryId: string;
  }>
): Promise<Article> {
  const resp = await apiClient.patch<Article>(`/v1/kb/articles/${articleId}`, payload);
  return resp.data as unknown as Article;
}

export async function deleteArticle(articleId: string): Promise<void> {
  await apiClient.delete(`/v1/kb/articles/${articleId}`);
}

// ── View + rating ─────────────────────────────────────────────────────────────

export async function recordView(articleId: string): Promise<void> {
  await apiClient.post(`/v1/kb/articles/${articleId}/view`);
}

export async function rateArticle(
  articleId: string,
  helpful: boolean,
  feedback?: string
): Promise<ArticleRating> {
  const resp = await apiClient.post<ArticleRating>(
    `/v1/kb/articles/${articleId}/rate`,
    { helpful, feedback }
  );
  return resp.data as unknown as ArticleRating;
}

// ── Suggest ───────────────────────────────────────────────────────────────────

export async function fetchSuggestions(
  subject: string,
  categoryId?: string,
  limit = 5
): Promise<SuggestResult[]> {
  const resp = await apiClient.get<SuggestResult[]>('/v1/kb/suggest', {
    params: { subject, category_id: categoryId, limit },
  });
  return resp.data as unknown as SuggestResult[];
}
