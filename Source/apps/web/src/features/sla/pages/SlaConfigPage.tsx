/**
 * SLA-8 · UI: SLA Config (admin) — policy matrix editor
 */
import React, { useState } from 'react';
import { useSlaPolicies, useCreateSlaPolicy, useUpdateSlaPolicy, useDeleteSlaPolicy } from '../hooks/use-sla';
import { PageShell } from '../../../components/layout/PageShell';
import { Header } from '../../../components/layout/Header';
import type { SLAPolicy, CreateSLAPolicyPayload } from '../api/sla-api';

const PRIORITIES = ['CRITICAL', 'URGENT', 'HIGH', 'MEDIUM', 'LOW'] as const;
const ACCOUNT_TIERS = ['STRATEGIC', 'ENTERPRISE', 'MID_MARKET', 'SMB', 'STARTUP'] as const;

const EMPTY_FORM: CreateSLAPolicyPayload = {
  name: '',
  priority: 'MEDIUM',
  accountTier: null,
  firstResponseHours: 4,
  resolutionHours: 24,
  businessHoursOnly: true,
  isActive: true,
};

export function SlaConfigPage(): React.ReactElement {
  const { data, isLoading, isError } = useSlaPolicies();
  const createMutation = useCreateSlaPolicy();
  const deleteMutation = useDeleteSlaPolicy();

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<CreateSLAPolicyPayload>(EMPTY_FORM);

  const updateMutation = useUpdateSlaPolicy(editId ?? '');

  const policies: SLAPolicy[] = (data as { policies: SLAPolicy[]; total: number } | undefined)?.policies ?? [];

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault();
    if (editId) {
      updateMutation.mutate(
        {
          name: form.name,
          firstResponseHours: form.firstResponseHours,
          resolutionHours: form.resolutionHours,
          businessHoursOnly: form.businessHoursOnly,
          isActive: form.isActive,
        },
        {
          onSuccess: () => {
            setShowForm(false);
            setEditId(null);
            setForm(EMPTY_FORM);
          },
        }
      );
    } else {
      createMutation.mutate(form, {
        onSuccess: () => {
          setShowForm(false);
          setForm(EMPTY_FORM);
        },
      });
    }
  }

  function handleEdit(policy: SLAPolicy): void {
    setEditId(policy.id);
    setForm({
      name: policy.name,
      priority: policy.priority,
      accountTier: policy.accountTier,
      firstResponseHours: policy.firstResponseHours,
      resolutionHours: policy.resolutionHours,
      businessHoursOnly: policy.businessHoursOnly,
      isActive: policy.isActive,
    });
    setShowForm(true);
  }

  function handleDelete(id: string): void {
    if (confirm('Delete this SLA policy?')) {
      deleteMutation.mutate(id);
    }
  }

  const priorityBadge: Record<string, string> = {
    CRITICAL: 'badge-error',
    URGENT: 'badge-warning',
    HIGH: 'badge-warning',
    MEDIUM: 'badge-info',
    LOW: 'badge-ghost',
  };

  const headerActions = (
    <button
      className="flex items-center gap-2 text-sm font-semibold text-white px-4 py-2 rounded-xl"
      style={{ background: '#507d2a' }}
      onClick={() => {
        setEditId(null);
        setForm(EMPTY_FORM);
        setShowForm(true);
      }}
      data-testid="add-policy-btn"
    >
      + Add Policy
    </button>
  );

  return (
    <PageShell>
      <Header title="SLA Configuration" subtitle="Manage SLA policies by priority and account tier" actions={headerActions} />
      <main className="flex-1 p-6 overflow-x-hidden">
        {/* Policy form modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md">
              <h2 className="text-lg font-semibold mb-4">
                {editId ? 'Edit SLA Policy' : 'New SLA Policy'}
              </h2>
              <form id="sla-policy-form" onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="label text-sm font-medium">Name</label>
                  <input
                    className="input input-bordered w-full"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    required
                    data-testid="policy-name"
                  />
                </div>
                <div>
                  <label className="label text-sm font-medium">Priority</label>
                  <select
                    className="select select-bordered w-full"
                    value={form.priority}
                    onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                    disabled={!!editId}
                    data-testid="policy-priority"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label text-sm font-medium">Account Tier (optional)</label>
                  <select
                    className="select select-bordered w-full"
                    value={form.accountTier ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, accountTier: e.target.value || null }))}
                    disabled={!!editId}
                  >
                    <option value="">All tiers</option>
                    {ACCOUNT_TIERS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label text-sm font-medium">Response Hours</label>
                    <input
                      type="number"
                      min={0}
                      className="input input-bordered w-full"
                      value={form.firstResponseHours}
                      onChange={(e) => setForm((f) => ({ ...f, firstResponseHours: Number(e.target.value) }))}
                      data-testid="response-hours"
                    />
                  </div>
                  <div>
                    <label className="label text-sm font-medium">Resolution Hours</label>
                    <input
                      type="number"
                      min={0}
                      className="input input-bordered w-full"
                      value={form.resolutionHours}
                      onChange={(e) => setForm((f) => ({ ...f, resolutionHours: Number(e.target.value) }))}
                      data-testid="resolution-hours"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={form.businessHoursOnly}
                    onChange={(e) => setForm((f) => ({ ...f, businessHoursOnly: e.target.checked }))}
                    id="biz-hours"
                  />
                  <label htmlFor="biz-hours" className="text-sm">Business hours only</label>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                    id="is-active"
                  />
                  <label htmlFor="is-active" className="text-sm">Active</label>
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="btn btn-primary flex-1"
                    disabled={createMutation.isPending || updateMutation.isPending}
                    data-testid="submit-policy"
                  >
                    {editId ? 'Save Changes' : 'Create Policy'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setShowForm(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Policy table */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800">SLA Policy Matrix</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Define response and resolution targets by priority and account tier.
            </p>
          </div>

          {isLoading && (
            <div className="p-8 text-center text-gray-400">Loading policies...</div>
          )}
          {isError && (
            <div className="p-8 text-center text-red-500">Failed to load SLA policies.</div>
          )}

          {!isLoading && !isError && (
            <div className="overflow-x-auto">
              <table className="table w-full" data-testid="policy-table">
                <thead>
                  <tr className="text-xs text-gray-500 uppercase">
                    <th>Name</th>
                    <th>Priority</th>
                    <th>Account Tier</th>
                    <th>Response (hrs)</th>
                    <th>Resolution (hrs)</th>
                    <th>Biz Hours</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {policies.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center text-gray-400 py-8">
                        No SLA policies configured. Click "Add Policy" to get started.
                      </td>
                    </tr>
                  )}
                  {policies.map((policy) => (
                    <tr key={policy.id} className="hover:bg-gray-50" data-testid="policy-row">
                      <td className="font-medium">{policy.name}</td>
                      <td>
                        <span className={`badge badge-sm ${priorityBadge[policy.priority] ?? 'badge-ghost'}`}>
                          {policy.priority}
                        </span>
                      </td>
                      <td>{policy.accountTier ?? <span className="text-gray-400">All</span>}</td>
                      <td>{policy.firstResponseHours}h</td>
                      <td>{policy.resolutionHours}h</td>
                      <td>{policy.businessHoursOnly ? 'Yes' : 'No'}</td>
                      <td>
                        <span className={`badge badge-sm ${policy.isActive ? 'badge-success' : 'badge-ghost'}`}>
                          {policy.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <button
                            className="btn btn-xs btn-ghost"
                            onClick={() => handleEdit(policy)}
                            data-testid="edit-policy"
                          >
                            Edit
                          </button>
                          <button
                            className="btn btn-xs btn-ghost text-red-500"
                            onClick={() => handleDelete(policy.id)}
                            data-testid="delete-policy"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </PageShell>
  );
}
