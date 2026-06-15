/**
 * KB-7 · Knowledge Base list page with category filters.
 * Mirrors 15-knowledge-base.html: KPI strip, category pills, article cards,
 * search, suggested articles section.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useArticles, useKbCategories } from '../hooks/use-kb';
import { cn } from '../../../lib/cn';
import type { Article } from '../api/kb-api';

// ── Helpers ───────────────────────────────────────────────────────────────────
function HelpfulBadge({ yes, no }: { yes: number; no: number }): React.ReactElement {
  const total = yes + no;
  const pct = total > 0 ? Math.round((yes / total) * 100) : null;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
      <svg className="w-3.5 h-3.5 text-green-500" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
      </svg>
      {pct !== null ? `${pct}% helpful` : 'No ratings'}
    </span>
  );
}

function ArticleCard({ article, onClick }: { article: Article; onClick: () => void }): React.ReactElement {
  return (
    <div
      className="bg-white rounded-2xl p-4 cursor-pointer hover:-translate-y-px transition-all"
      style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)' }}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="text-[14px] font-semibold text-gray-900 truncate">{article.title}</h3>
          {article.excerpt && (
            <p className="text-[12px] text-gray-500 mt-0.5 line-clamp-2">{article.excerpt}</p>
          )}
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            <HelpfulBadge yes={article.helpfulYes} no={article.helpfulNo} />
            <span className="text-[11px] text-gray-400 flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              {article.views} views
            </span>
            {article.tags.slice(0, 3).map(tag => (
              <span key={tag} className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-green-50 text-green-700">
                {tag}
              </span>
            ))}
          </div>
        </div>
        <span className={cn('text-[11px] font-bold px-2 py-1 rounded-full flex-shrink-0',
          article.isPublished ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500')}>
          {article.isPublished ? 'Published' : 'Draft'}
        </span>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export function KbListPage(): React.ReactElement {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [publishedOnly, setPublishedOnly] = useState(false);

  const { data: categoriesData } = useKbCategories();
  const { data, isLoading, isError } = useArticles({
    search: search || undefined,
    category_id: categoryId,
    published_only: publishedOnly,
    page_size: 50,
  });

  const categories = categoriesData ?? [];
  const articles: Article[] = data?.items ?? [];
  const total = data?.total ?? 0;
  const published = articles.filter(a => a.isPublished).length;

  useSetHeaderActions(
    <div className="flex items-center gap-2">
      <button
        className="flex items-center gap-2 text-[13px] font-semibold text-white px-4 py-2 rounded-xl"
        style={{ background: '#507d2a' }}
        onClick={() => navigate('/kb/new')}
      >
        <svg className="w-4 h-4" fill="none" stroke="white" strokeWidth="2.5" viewBox="0 0 24 24">
          <path strokeLinecap="round" d="M12 4v16m8-8H4" />
        </svg>
        New Article
      </button>
    </div>,
    []
  );

  return (
    <PageShell title="Knowledge Base" subtitle="Internal IT support articles, runbooks and troubleshooting guides">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {[
          { label: 'Total Articles', value: total, color: '#507d2a', icon: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253' },
          { label: 'Published', value: published, color: '#16a34a', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
          { label: 'Categories', value: categories.length, color: '#7c3aed', icon: 'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z' },
          { label: 'Drafts', value: articles.filter(a => !a.isPublished).length, color: '#d97706', icon: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z' },
        ].map(kpi => (
          <div key={kpi.label} className="bg-white rounded-2xl p-4 flex items-center gap-3" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)' }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: kpi.color }}>
              <svg className="w-5 h-5" fill="none" stroke="white" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" d={kpi.icon} />
              </svg>
            </div>
            <div>
              <p className="text-[11px] text-gray-500 font-semibold">{kpi.label}</p>
              <p className="text-[22px] font-extrabold text-gray-900 leading-tight">{kpi.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-5 min-w-0">
        {/* Left: category filters */}
        <div className="w-56 flex-shrink-0">
          <div className="bg-white rounded-2xl p-4" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07)' }}>
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-3">Categories</p>
            <button
              className={cn('flex items-center gap-2 w-full px-3 py-2 rounded-xl text-[13px] font-semibold mb-1 transition-all',
                !categoryId ? 'text-white' : 'text-gray-700 hover:bg-gray-50')}
              style={!categoryId ? { background: '#507d2a' } : {}}
              onClick={() => setCategoryId(undefined)}
            >
              All Articles
            </button>
            {categories.map(cat => (
              <button
                key={cat.id}
                className={cn('flex items-center gap-2 w-full px-3 py-2 rounded-xl text-[13px] font-semibold mb-1 transition-all',
                  categoryId === cat.id ? 'text-white' : 'text-gray-700 hover:bg-gray-50')}
                style={categoryId === cat.id ? { background: '#507d2a' } : {}}
                onClick={() => setCategoryId(cat.id)}
              >
                {cat.name}
              </button>
            ))}
            <div className="mt-3 pt-3 border-t border-gray-100">
              <label className="flex items-center gap-2 text-[13px] text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs"
                  checked={publishedOnly}
                  onChange={e => setPublishedOnly(e.target.checked)}
                />
                Published only
              </label>
            </div>
          </div>
        </div>

        {/* Right: article list */}
        <div className="flex-1 min-w-0">
          {/* Search bar */}
          <div className="mb-4">
            <input
              type="text"
              placeholder="Search articles..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-[13px] text-gray-900 focus:outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
            />
          </div>

          {isLoading && (
            <div className="flex justify-center py-12">
              <span className="loading loading-spinner loading-md text-green-700" />
            </div>
          )}
          {isError && (
            <div className="alert alert-error text-sm">Failed to load articles.</div>
          )}
          {!isLoading && !isError && articles.length === 0 && (
            <div className="text-center py-16 text-gray-400">
              <p className="text-lg font-semibold mb-1">No articles found</p>
              <p className="text-sm">Try a different search or category.</p>
            </div>
          )}
          <div className="flex flex-col gap-3">
            {articles.map(article => (
              <ArticleCard
                key={article.id}
                article={article}
                onClick={() => navigate(`/kb/${article.id}`)}
              />
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
