/**
 * KB-9 · Article view page with helpfulness rating and view counter.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useArticle, useRateArticle, useRecordView } from '../hooks/use-kb';
import { cn } from '../../../lib/cn';

export function ArticleViewPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const articleId = id ?? '';

  const { data: article, isLoading, isError } = useArticle(articleId);
  const rateArticle = useRateArticle();
  const recordView = useRecordView();
  const [rated, setRated] = useState<boolean | null>(null);

  // Record view on mount
  useEffect(() => {
    if (articleId) {
      recordView.mutate(articleId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articleId]);

  const handleRate = async (helpful: boolean): Promise<void> => {
    if (rated !== null) return; // already rated
    await rateArticle.mutateAsync({ articleId, helpful });
    setRated(helpful);
  };

  useSetHeaderActions(
    <div className="flex items-center gap-2">
      <button
        className="btn btn-sm btn-ghost text-gray-600"
        onClick={() => navigate('/kb')}
      >
        ← Back to KB
      </button>
      {article && (
        <button
          className="btn btn-sm text-white"
          style={{ background: '#507d2a' }}
          onClick={() => navigate(`/kb/${articleId}/edit`)}
        >
          Edit Article
        </button>
      )}
    </div>,
    [article, articleId]
  );

  if (isLoading) {
    return (
      <PageShell title="Article" subtitle="">
        <div className="flex justify-center py-16">
          <span className="loading loading-spinner loading-lg text-green-700" />
        </div>
      </PageShell>
    );
  }

  if (isError || !article) {
    return (
      <PageShell title="Article Not Found" subtitle="">
        <div className="alert alert-error">Article not found or failed to load.</div>
      </PageShell>
    );
  }

  const helpfulPct =
    article.helpfulYes + article.helpfulNo > 0
      ? Math.round((article.helpfulYes / (article.helpfulYes + article.helpfulNo)) * 100)
      : null;

  return (
    <PageShell title={article.title} subtitle={article.excerpt ?? ''}>
      <div className="max-w-3xl mx-auto">
        {/* Meta bar */}
        <div className="flex items-center gap-4 mb-5 text-[12px] text-gray-500">
          <span className={cn('px-2.5 py-1 rounded-full font-semibold text-[11px]',
            article.isPublished ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500')}>
            {article.isPublished ? 'Published' : 'Draft'}
          </span>
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            {article.views} views
          </span>
          {helpfulPct !== null && (
            <span className="flex items-center gap-1 text-green-600">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
              </svg>
              {helpfulPct}% helpful
            </span>
          )}
          {article.tags.map(tag => (
            <span key={tag} className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-green-50 text-green-700">
              {tag}
            </span>
          ))}
        </div>

        {/* Article body */}
        <div
          className="bg-white rounded-2xl p-6 mb-5 prose prose-sm max-w-none"
          style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)' }}
        >
          <pre className="whitespace-pre-wrap font-sans text-[14px] text-gray-800 leading-relaxed">
            {article.body}
          </pre>
        </div>

        {/* Helpfulness rating (KB-9) */}
        <div
          className="bg-white rounded-2xl p-5"
          style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.07)' }}
        >
          <p className="text-[14px] font-semibold text-gray-800 mb-3">Was this article helpful?</p>
          {rated !== null ? (
            <p className="text-[13px] text-green-600 font-semibold">
              Thank you for your feedback!
            </p>
          ) : (
            <div className="flex items-center gap-3">
              <button
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-semibold border border-green-200 text-green-700 hover:bg-green-50 transition-colors"
                onClick={() => handleRate(true)}
                disabled={rateArticle.isPending}
                aria-label="Mark article as helpful"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
                </svg>
                Yes ({article.helpfulYes})
              </button>
              <button
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-semibold border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
                onClick={() => handleRate(false)}
                disabled={rateArticle.isPending}
                aria-label="Mark article as not helpful"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" d="M10 14H5.236a2 2 0 01-1.789-2.894l3.5-7A2 2 0 018.736 3h4.018a2 2 0 01.485.06l3.76.94m-7 10v5a2 2 0 002 2h.095c.5 0 .905-.405.905-.905 0-.714.211-1.412.608-2.006L17 13V4m-7 10h2m5-10h2a2 2 0 012 2v6a2 2 0 01-2 2h-2.5" />
                </svg>
                No ({article.helpfulNo})
              </button>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}
