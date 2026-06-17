/**
 * CONTR-10: Contract Detail page — version history, amendments, renewal countdown, sign button.
 */
import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useContract, useCreateAmendment, useSignContract } from '../hooks/use-contracts';
import type { ContractStatus } from '../api/contract-api';
import { cn } from '../../../lib/cn';

const STATUS_CONFIG: Record<ContractStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'Draft', cls: 'badge-ghost' },
  ACTIVE: { label: 'Active', cls: 'badge-success text-white' },
  EXPIRED: { label: 'Expired', cls: 'badge-error text-white' },
  TERMINATED: { label: 'Terminated', cls: 'bg-gray-200 text-gray-600' },
  PENDING_RENEWAL: { label: 'Pending Renewal', cls: 'badge-warning' },
  RENEWED: { label: 'Renewed', cls: 'badge-info text-white' },
};

const SIG_STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Pending', cls: 'badge-warning' },
  SIGNED: { label: 'Signed', cls: 'badge-success text-white' },
  DECLINED: { label: 'Declined', cls: 'badge-error text-white' },
  EXPIRED: { label: 'Expired', cls: 'badge-ghost' },
};

function daysUntilExpiry(endDate?: string | null): number | null {
  if (!endDate) return null;
  const now = new Date();
  const end = new Date(endDate);
  return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function RenewalCountdown({ endDate, noticeDays }: { endDate?: string | null; noticeDays: number }): React.ReactElement {
  const days = daysUntilExpiry(endDate);
  if (days === null) return <div className="text-gray-400 text-sm">No expiry date set</div>;

  const pct = Math.max(0, Math.min(100, ((365 - days) / 365) * 100));
  const color = days < 0 ? '#ef4444' : days <= 30 ? '#ef4444' : days <= 60 ? '#f97316' : days <= 90 ? '#eab308' : '#507d2a';

  return (
    <div>
      <div className="flex justify-between text-xs text-gray-500 mb-1">
        <span>Contract timeline</span>
        <span style={{ color }}>
          {days < 0 ? `Expired ${Math.abs(days)} days ago` : `${days} days remaining`}
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-gray-100">
        <div className="h-2 rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <div className="flex justify-between text-xs text-gray-400 mt-1">
        <span>Reminder at {noticeDays}d</span>
        {endDate && (
          <span>Expires {new Date(endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        )}
      </div>
    </div>
  );
}

export function ContractDetailPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { data: contract, isLoading } = useContract(id ?? '');
  const signMut = useSignContract(id ?? '');
  const amendMut = useCreateAmendment(id ?? '');

  const [showSignForm, setShowSignForm] = useState(false);
  const [showAmendForm, setShowAmendForm] = useState(false);
  const [signerName, setSignerName] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [amendTitle, setAmendTitle] = useState('');
  const [amendDesc, setAmendDesc] = useState('');

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="loading loading-spinner loading-md" style={{ color: '#507d2a' }} />
      </div>
    );
  }
  if (!contract) return <div className="p-6 text-gray-500">Contract not found.</div>;

  const statusCfg = STATUS_CONFIG[contract.status] ?? { label: contract.status, cls: 'badge-ghost' };

  async function handleSign(): Promise<void> {
    if (!signerName || !signerEmail) return;
    await signMut.mutateAsync({ signerName, signerEmail, provider: 'docusign' });
    setShowSignForm(false);
    setSignerName('');
    setSignerEmail('');
  }

  async function handleAmend(): Promise<void> {
    if (!amendTitle) return;
    await amendMut.mutateAsync({ title: amendTitle, description: amendDesc || undefined });
    setShowAmendForm(false);
    setAmendTitle('');
    setAmendDesc('');
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <button className="text-gray-400 hover:text-gray-600" onClick={() => navigate('/contracts')}>
              ← Contracts
            </button>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{contract.title}</h1>
          <div className="flex items-center gap-2 mt-1">
            <span className="font-mono text-sm text-gray-400">{contract.contractNumber}</span>
            <span className={cn('badge badge-sm', statusCfg.cls)}>{statusCfg.label}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            className="btn btn-sm btn-outline"
            onClick={() => navigate(`/contracts/${id}/edit`)}
          >
            Edit
          </button>
          <button
            className="btn btn-sm text-white"
            style={{ backgroundColor: '#507d2a' }}
            onClick={() => setShowSignForm(true)}
            data-testid="sign-button"
          >
            Request Signature
          </button>
        </div>
      </div>

      <div className="flex gap-6">
        {/* Main */}
        <div className="flex-1 flex flex-col gap-4">
          {/* Renewal timeline */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Renewal Timeline</h3>
            <RenewalCountdown endDate={contract.endDate} noticeDays={contract.renewalNoticeDays} />
          </div>

          {/* Amendments */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-gray-700">Amendments &amp; Change Orders</h3>
              <button
                className="btn btn-xs btn-outline"
                onClick={() => setShowAmendForm(true)}
              >
                + Add Amendment
              </button>
            </div>

            {showAmendForm && (
              <div className="bg-gray-50 rounded-lg p-4 mb-4 border border-gray-200">
                <div className="flex flex-col gap-2">
                  <input
                    className="input input-bordered input-sm w-full"
                    placeholder="Amendment title *"
                    value={amendTitle}
                    onChange={(e) => setAmendTitle(e.target.value)}
                  />
                  <textarea
                    className="textarea textarea-bordered w-full text-sm"
                    rows={2}
                    placeholder="Description"
                    value={amendDesc}
                    onChange={(e) => setAmendDesc(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button className="btn btn-sm btn-ghost" onClick={() => setShowAmendForm(false)}>Cancel</button>
                    <button
                      className="btn btn-sm text-white"
                      style={{ backgroundColor: '#507d2a' }}
                      onClick={handleAmend}
                      disabled={amendMut.isPending}
                    >
                      Save Amendment
                    </button>
                  </div>
                </div>
              </div>
            )}

            {(contract.amendments ?? []).length === 0 ? (
              <p className="text-sm text-gray-400 italic">No amendments yet.</p>
            ) : (
              <div className="flex flex-col gap-3" data-testid="amendments-list">
                {[...(contract.amendments ?? [])].sort((a, b) =>
                  new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
                ).map((amend, idx) => (
                  <div key={amend.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold"
                        style={{ backgroundColor: '#507d2a' }}
                      >
                        {idx + 1}
                      </div>
                      {idx < (contract.amendments?.length ?? 0) - 1 && (
                        <div className="w-0.5 flex-1 bg-gray-200 mt-1" />
                      )}
                    </div>
                    <div className="flex-1 pb-3">
                      <p className="text-sm font-semibold text-gray-800">{amend.title}</p>
                      {amend.description && (
                        <p className="text-xs text-gray-500 mt-0.5">{amend.description}</p>
                      )}
                      <p className="text-xs text-gray-400 mt-1">
                        {new Date(amend.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Signatures */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Signatories</h3>

            {showSignForm && (
              <div className="bg-gray-50 rounded-lg p-4 mb-4 border border-gray-200">
                <div className="flex flex-col gap-2">
                  <input
                    className="input input-bordered input-sm w-full"
                    placeholder="Signer name *"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                  />
                  <input
                    className="input input-bordered input-sm w-full"
                    placeholder="Signer email *"
                    type="email"
                    value={signerEmail}
                    onChange={(e) => setSignerEmail(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button className="btn btn-sm btn-ghost" onClick={() => setShowSignForm(false)}>Cancel</button>
                    <button
                      className="btn btn-sm text-white"
                      style={{ backgroundColor: '#507d2a' }}
                      onClick={handleSign}
                      disabled={signMut.isPending}
                      data-testid="send-sign-request"
                    >
                      Send Signature Request
                    </button>
                  </div>
                </div>
              </div>
            )}

            {(contract.signatures ?? []).length === 0 && !showSignForm ? (
              <p className="text-sm text-gray-400 italic">No signature requests yet.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {(contract.signatures ?? []).map((sig) => {
                  const sigCfg = SIG_STATUS_CONFIG[sig.status] ?? { label: sig.status, cls: 'badge-ghost' };
                  return (
                    <div key={sig.id} className="flex items-center justify-between py-2 border-b border-gray-50">
                      <div>
                        <p className="text-sm font-medium text-gray-800">{sig.signerName}</p>
                        <p className="text-xs text-gray-400">{sig.signerEmail}</p>
                      </div>
                      <span className={cn('badge badge-sm', sigCfg.cls)}>{sigCfg.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="w-72 flex flex-col gap-4">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Contract Info</h3>
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-500">Value</dt>
                <dd className="font-medium text-gray-900">
                  {contract.value
                    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: contract.currency }).format(parseFloat(contract.value))
                    : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Auto-Renew</dt>
                <dd className="font-medium">{contract.autoRenew ? 'Yes' : 'No'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Notice Days</dt>
                <dd className="font-medium">{contract.renewalNoticeDays}d</dd>
              </div>
              {contract.startDate && (
                <div className="flex justify-between">
                  <dt className="text-gray-500">Start</dt>
                  <dd className="font-medium">{new Date(contract.startDate).toLocaleDateString('en-IN')}</dd>
                </div>
              )}
              {contract.endDate && (
                <div className="flex justify-between">
                  <dt className="text-gray-500">End</dt>
                  <dd className="font-medium">{new Date(contract.endDate).toLocaleDateString('en-IN')}</dd>
                </div>
              )}
            </dl>
          </div>

          {contract.terms && (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-2">Terms</h3>
              <p className="text-xs text-gray-600 whitespace-pre-wrap leading-relaxed">{contract.terms}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
