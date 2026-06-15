/**
 * KB-8 · Article editor page (create/edit).
 * Provides a rich-text-like textarea for the article body (Markdown).
 */
import React, { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useCreateArticle, useUpdateArticle, useArticle, useKbCategories } from '../hooks/use-kb';
import { cn } from '../../../lib/cn';

// ── Schema ────────────────────────────────────────────────────────────────────
const articleFormSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  slug: z.string().min(1, 'Slug is required').regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, hyphens'),
  body: z.string().min(1, 'Body is required'),
  excerpt: z.string().optional(),
  isPublished: z.boolean(),
  categoryId: z.string().optional(),
  tagsInput: z.string().optional(), // comma-separated display field
});

type ArticleFormValues = z.infer<typeof articleFormSchema>;

// ── Constants ─────────────────────────────────────────────────────────────────
const FL = 'flex flex-col gap-1';
const INPUT = 'input input-bordered w-full text-[13px] bg-gray-50 focus:border-green-600';
const CARD = 'bg-white rounded-2xl p-5';
const SHADOW = '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)';

// ── Page ──────────────────────────────────────────────────────────────────────
export function ArticleEditorPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id;

  const { data: existing } = useArticle(id ?? '');
  const { data: categories } = useKbCategories();
  const createArticle = useCreateArticle();
  const updateArticle = useUpdateArticle();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ArticleFormValues>({
    resolver: zodResolver(articleFormSchema),
    defaultValues: { isPublished: false, tagsInput: '' },
  });

  // Populate form when editing existing
  useEffect(() => {
    if (existing) {
      reset({
        title: existing.title,
        slug: existing.slug,
        body: existing.body,
        excerpt: existing.excerpt ?? '',
        isPublished: existing.isPublished,
        categoryId: existing.categoryId ?? '',
        tagsInput: existing.tags.join(', '),
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: ArticleFormValues): Promise<void> => {
    const { tagsInput, ...rest } = values;
    const tags = tagsInput
      ? tagsInput.split(',').map(t => t.trim()).filter(Boolean)
      : [];

    const payload = {
      ...rest,
      tags,
      categoryId: rest.categoryId || undefined,
    };

    if (isEdit && id) {
      await updateArticle.mutateAsync({ id, payload });
    } else {
      await createArticle.mutateAsync(payload);
    }
    navigate('/kb');
  };

  useSetHeaderActions(
    <div className="flex items-center gap-2">
      <button
        className="btn btn-sm btn-ghost text-gray-600"
        onClick={() => navigate('/kb')}
      >
        Cancel
      </button>
      <button
        type="submit"
        form="article-form"
        className="btn btn-sm text-white"
        style={{ background: '#507d2a' }}
        disabled={isSubmitting}
      >
        {isSubmitting ? 'Saving...' : isEdit ? 'Update Article' : 'Publish Article'}
      </button>
    </div>,
    [isEdit, isSubmitting]
  );

  return (
    <PageShell
      title={isEdit ? 'Edit Article' : 'New Article'}
      subtitle={isEdit ? 'Update the knowledge base article' : 'Create a new knowledge base article'}
    >
      <form id="article-form" onSubmit={handleSubmit(onSubmit)}>
        <div className="flex gap-5 min-w-0">
          {/* Main content */}
          <div className="flex-1 min-w-0 flex flex-col gap-4">
            <div className={CARD} style={{ boxShadow: SHADOW }}>
              <div className="flex items-center gap-3 mb-4 pb-3 border-b border-gray-100">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#507d2a' }}>
                  <svg className="w-4 h-4" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </div>
                <h2 className="text-[14px] font-bold text-gray-800">Article Content</h2>
              </div>

              <div className={cn(FL, 'mb-4')}>
                <label className="text-[12px] font-semibold text-gray-600">Title *</label>
                <input {...register('title')} className={INPUT} placeholder="Article title" />
                {errors.title && <p className="text-red-500 text-[11px]">{errors.title.message}</p>}
              </div>

              <div className={cn(FL, 'mb-4')}>
                <label className="text-[12px] font-semibold text-gray-600">Excerpt</label>
                <input {...register('excerpt')} className={INPUT} placeholder="Short summary shown in lists" />
              </div>

              <div className={FL}>
                <label className="text-[12px] font-semibold text-gray-600">Body (Markdown) *</label>
                <textarea
                  {...register('body')}
                  className="textarea textarea-bordered w-full text-[13px] bg-gray-50 focus:border-green-600 min-h-[320px] font-mono"
                  placeholder="Write article content in Markdown..."
                />
                {errors.body && <p className="text-red-500 text-[11px]">{errors.body.message}</p>}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="w-72 flex-shrink-0 flex flex-col gap-4">
            <div className={CARD} style={{ boxShadow: SHADOW }}>
              <div className="flex items-center gap-3 mb-4 pb-3 border-b border-gray-100">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-violet-600">
                  <svg className="w-4 h-4" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </div>
                <h2 className="text-[14px] font-bold text-gray-800">Settings</h2>
              </div>

              <div className={cn(FL, 'mb-4')}>
                <label className="text-[12px] font-semibold text-gray-600">Slug *</label>
                <input {...register('slug')} className={INPUT} placeholder="url-friendly-slug" />
                {errors.slug && <p className="text-red-500 text-[11px]">{errors.slug.message}</p>}
              </div>

              <div className={cn(FL, 'mb-4')}>
                <label className="text-[12px] font-semibold text-gray-600">Category</label>
                <select {...register('categoryId')} className="select select-bordered w-full text-[13px] bg-gray-50">
                  <option value="">No category</option>
                  {(categories ?? []).map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className={cn(FL, 'mb-4')}>
                <label className="text-[12px] font-semibold text-gray-600">Tags (comma-separated)</label>
                <input {...register('tagsInput')} className={INPUT} placeholder="password, reset, account" />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isPublished"
                  {...register('isPublished')}
                  className="checkbox checkbox-sm"
                  style={{ accentColor: '#507d2a' }}
                />
                <label htmlFor="isPublished" className="text-[13px] font-semibold text-gray-700 cursor-pointer">
                  Publish immediately
                </label>
              </div>
            </div>
          </div>
        </div>
      </form>
    </PageShell>
  );
}
