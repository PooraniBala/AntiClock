/**
 * Email Template Manager page — CRUD templates with preview (COMM-11).
 */
import React, { useState } from 'react';
import { cn } from '../../../lib/cn';
import {
  useEmailTemplates,
  useCreateEmailTemplate,
  useUpdateEmailTemplate,
  useDeleteEmailTemplate,
  usePreviewEmailTemplate,
} from '../hooks/use-comms';
import type { EmailTemplate } from '../api/comms-api';

const CARD = 'bg-base-100 rounded-xl shadow-sm p-6';

interface TemplateFormData {
  name: string;
  subject: string;
  body: string;
  isActive: boolean;
}

const EMPTY_FORM: TemplateFormData = {
  name: '',
  subject: '',
  body: '',
  isActive: true,
};

export function EmailTemplateManagerPage(): React.ReactElement {
  const { data: templates = [], isLoading } = useEmailTemplates();
  const createTemplate = useCreateEmailTemplate();
  const updateTemplate = useUpdateEmailTemplate();
  const deleteTemplate = useDeleteEmailTemplate();
  const previewTemplate = usePreviewEmailTemplate();

  const [editing, setEditing] = useState<EmailTemplate | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<TemplateFormData>(EMPTY_FORM);
  const [previewVars, setPreviewVars] = useState<Record<string, string>>({});
  const [previewResult, setPreviewResult] = useState<{ subject: string; body: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const openCreate = (): void => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
    setShowPreview(false);
    setPreviewResult(null);
  };

  const openEdit = (t: EmailTemplate): void => {
    setEditing(t);
    setForm({ name: t.name, subject: t.subject, body: t.body, isActive: t.isActive });
    setShowForm(true);
    setShowPreview(false);
    setPreviewResult(null);
  };

  const handleSave = (): void => {
    if (!form.name.trim() || !form.subject.trim() || !form.body.trim()) return;
    if (editing) {
      updateTemplate.mutate(
        { id: editing.id, payload: { name: form.name, subject: form.subject, body: form.body, isActive: form.isActive } },
        { onSuccess: () => setShowForm(false) }
      );
    } else {
      createTemplate.mutate(
        { name: form.name, subject: form.subject, body: form.body, isActive: form.isActive },
        { onSuccess: () => setShowForm(false) }
      );
    }
  };

  const handlePreview = (): void => {
    if (!editing) return;
    previewTemplate.mutate(
      { id: editing.id, variables: previewVars },
      {
        onSuccess: (data) => {
          setPreviewResult(data);
          setShowPreview(true);
        },
      }
    );
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Email Templates</h1>
          <p className="text-gray-500 text-sm mt-1">Manage reusable email templates with variable substitution</p>
        </div>
        <button
          data-testid="create-template-btn"
          className="btn btn-primary text-white bg-[#507d2a] border-[#507d2a]"
          onClick={openCreate}
        >
          + New Template
        </button>
      </div>

      {/* Template form */}
      {showForm && (
        <div className={cn(CARD, 'border border-[#507d2a]/30')}>
          <h2 className="text-lg font-semibold mb-4">{editing ? 'Edit Template' : 'New Template'}</h2>
          <div className="space-y-4">
            <div>
              <label className="label label-text text-sm font-medium">Name</label>
              <input
                data-testid="template-name"
                className="input input-bordered w-full"
                placeholder="e.g. Welcome Email"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="label label-text text-sm font-medium">
                Subject <span className="text-gray-400 font-normal">(use {'{{variable}}'} for placeholders)</span>
              </label>
              <input
                data-testid="template-subject"
                className="input input-bordered w-full"
                placeholder="e.g. Hello {{name}}, your invoice is ready"
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
              />
            </div>
            <div>
              <label className="label label-text text-sm font-medium">Body (HTML)</label>
              <textarea
                data-testid="template-body"
                className="textarea textarea-bordered w-full font-mono text-sm"
                rows={8}
                placeholder="<p>Dear {{name}},</p>"
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                checked={form.isActive}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                data-testid="template-active"
              />
              <label className="text-sm">Active</label>
            </div>

            {/* Preview section (only for existing templates) */}
            {editing && (
              <div className="border-t border-base-200 pt-4">
                <h3 className="text-sm font-semibold mb-2">Preview with variables</h3>
                <div className="flex gap-2 flex-wrap mb-2">
                  {['name', 'company', 'amount', 'date'].map((v) => (
                    <div key={v} className="flex items-center gap-1">
                      <span className="text-xs text-gray-500">{`{{${v}}}`}:</span>
                      <input
                        data-testid={`preview-var-${v}`}
                        className="input input-bordered input-xs w-24"
                        placeholder={v}
                        value={previewVars[v] ?? ''}
                        onChange={(e) => setPreviewVars((p) => ({ ...p, [v]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
                <button
                  data-testid="preview-btn"
                  className="btn btn-sm btn-outline"
                  onClick={handlePreview}
                  disabled={previewTemplate.isPending}
                >
                  {previewTemplate.isPending ? <span className="loading loading-xs" /> : 'Preview'}
                </button>

                {showPreview && previewResult && (
                  <div className="mt-3 border border-base-300 rounded-lg overflow-hidden" data-testid="preview-result">
                    <div className="bg-base-200 px-4 py-2 text-sm font-medium">
                      Subject: {previewResult.subject}
                    </div>
                    <div
                      className="p-4 text-sm prose max-w-none"
                      dangerouslySetInnerHTML={{ __html: previewResult.body }}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2 justify-end">
              <button className="btn btn-ghost" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button
                data-testid="save-template-btn"
                className="btn btn-primary bg-[#507d2a] border-[#507d2a] text-white"
                onClick={handleSave}
                disabled={!form.name.trim() || !form.subject.trim() || !form.body.trim() || createTemplate.isPending || updateTemplate.isPending}
              >
                {createTemplate.isPending || updateTemplate.isPending ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : (
                  'Save'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Templates list */}
      {isLoading && (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg" />
        </div>
      )}

      {!isLoading && templates.length === 0 && (
        <div className="text-center py-12 text-gray-400" data-testid="no-templates">
          No templates yet. Create your first email template.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {templates.map((t) => (
          <div
            key={t.id}
            data-testid={`template-card-${t.id}`}
            className={cn(CARD, 'border border-base-200 space-y-2')}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-sm">{t.name}</h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">{t.subject}</p>
              </div>
              <span
                className={cn(
                  'badge badge-sm',
                  t.isActive ? 'badge-success' : 'badge-ghost'
                )}
              >
                {t.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <p className="text-xs text-gray-400 line-clamp-2">{t.body.replace(/<[^>]*>/g, '')}</p>
            <div className="flex gap-2 pt-1">
              <button
                data-testid={`edit-template-${t.id}`}
                className="btn btn-xs btn-outline flex-1"
                onClick={() => openEdit(t)}
              >
                Edit
              </button>
              <button
                data-testid={`delete-template-${t.id}`}
                className="btn btn-xs btn-error btn-outline"
                onClick={() => deleteTemplate.mutate(t.id)}
                disabled={deleteTemplate.isPending}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
