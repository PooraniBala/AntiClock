/**
 * CONTR-8: Contracts Table page — mirrors 08-contracts.html
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContracts } from '../hooks/use-contracts';
import type { Contract, ContractStatus } from '../api/contract-api';
import { cn } from '../../../lib/cn';

const STATUS_CONFIG: Record<ContractStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'Draft', cls: 'badge-ghost' },
  ACTIVE: { label: 'Active', cls: 'badge-success text-white' },
  EXPIRED: { label: 'Expired', cls: 'badge-error text-white' },
  TERMINATED: { label: 'Terminated', cls: 'bg-gray-200 text-gray-600' },
  PENDING_RENEWAL: { label: 'Pending Renewal', cls: 'badge-warning' },
  RENEWED: { label: 'Renewed', cls: 'badge-info text-white' },
};

function formatCurrency(value?: string | null, currency = 'INR'): string {
  if (!value) return '—';
  const num = parseFloat(value);
  if (isNaN(num)) return value;
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(2)} L`;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(num);
}

function daysUntilExpiry(endDate?: string | null): number | null {
  if (!endDate) return null;
  const now = new Date();
  const end = new Date(endDate);
  return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function ExpiryBadge({ endDate }: { endDate?: string | null }): React.ReactElement {
  const days = daysUntilExpiry(endDate);
  if (days === null) return <span className="text-gray-300 text-xs">—</span>;
  if (days < 0) return <span className="text-xs text-red-500 font-medium">Expired</span>;
  if (days <= 30) return <span className="text-xs text-red-500 font-semibold">{days}d left</span>;
  if (days <= 60) return <span className="text-xs text-orange-500 font-medium">{days}d left</span>;
  if (days <= 90) return <span className="text-xs text-yellow-600 font-medium">{days}d left</span>;
  return <span className="text-xs text-gray-500">{new Date(endDate!).toLocaleDateString('en-IN')}</span>;
}

function ContractRow({ contract }: { contract: Contract }): React.ReactElement {
  const navigate = useNavigate();
  const statusCfg = STATUS_CONFIG[contract.status] ?? { label: contract.status, cls: 'badge-ghost' };

  return (
    <tr
      className="hover:bg-gray-50 cursor-pointer"
      onClick={() => navigate(`/contracts/${contract.id}`)}
      data-testid={`contract-row-${contract.id}`}
    >
      <td className="py-3 px-4 text-xs font-mono text-gray-500">{contract.contractNumber}</td>
      <td className="py-3 px-4">
        <span className="text-sm font-medium text-gray-900 line-clamp-1">{contract.title}</span>
      </td>
      <td className="py-3 px-4">
        <span className={cn('badge badge-sm', statusCfg.cls)}>{statusCfg.label}</span>
      </td>
      <td className="py-3 px-4 text-sm text-gray-700">{formatCurrency(contract.value, contract.currency)}</td>
      <td className="py-3 px-4">
        <ExpiryBadge endDate={contract.endDate} />
      </td>
      <td className="py-3 px-4">
        {contract.autoRenew ? (
          <span className="text-xs text-green-600 font-medium">Auto-renew</span>
        ) : (
          <span className="text-xs text-gray-400">Manual</span>
        )}
      </td>
      <td className="py-3 px-4 text-xs text-gray-400">
        {new Date(contract.createdAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })}
      </td>
    </tr>
  );
}

export function ContractsTablePage(): React.ReactElement {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ContractStatus | ''>('');

  const { data: contracts = [], isLoading } = useContracts(
    statusFilter ? { status: statusFilter } : undefined,
  );

  const filtered = contracts.filter((c) =>
    !search ||
    c.title.toLowerCase().includes(search.toLowerCase()) ||
    c.contractNumber.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Contracts</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage contracts, renewals &amp; eSignatures</p>
        </div>
        <button
          className="btn btn-sm text-white"
          style={{ backgroundColor: '#507d2a' }}
          onClick={() => navigate('/contracts/new')}
        >
          + New Contract
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <input
          type="text"
          className="input input-bordered input-sm w-64"
          placeholder="Search contracts..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="search-input"
        />
        <select
          className="select select-bordered select-sm"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ContractStatus | '')}
          data-testid="status-filter"
        >
          <option value="">All statuses</option>
          {Object.entries(STATUS_CONFIG).map(([val, cfg]) => (
            <option key={val} value={val}>{cfg.label}</option>
          ))}
        </select>
        <button
          className="btn btn-sm btn-outline"
          onClick={() => navigate('/contracts/renewals')}
        >
          Renewal Pipeline
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <span className="loading loading-spinner loading-md" style={{ color: '#507d2a' }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <p className="text-lg font-medium">No contracts found</p>
            <p className="text-sm mt-1">Create your first contract to get started</p>
          </div>
        ) : (
          <table className="w-full" data-testid="contracts-table">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Number</th>
                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Title</th>
                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Value</th>
                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Expires</th>
                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Renewal</th>
                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((c) => (
                <ContractRow key={c.id} contract={c} />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
