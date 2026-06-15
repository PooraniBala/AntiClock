/**
 * PIPE-12: Deal list view — filterable, color-coded by value/age/priority.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useOpportunities } from '../hooks/usePipeline';
import { cn } from '../../../lib/cn';
import type { Opportunity } from '../api/pipelineApi';

const STATUS_OPTIONS = ['', 'OPEN', 'WON', 'LOST', 'ON_HOLD'];

const STATUS_BADGE: Record<string, string> = {
  OPEN: 'bg-blue-100 text-blue-700',
  WON: 'bg-green-100 text-green-700',
  LOST: 'bg-red-100 text-red-700',
  ON_HOLD: 'bg-yellow-100 text-yellow-700',
};

const PRIORITY_ROW_BORDER: Record<string, string> = {
  green: 'border-l-4 border-l-green-400',
  yellow: 'border-l-4 border-l-yellow-400',
  orange: 'border-l-4 border-l-orange-400',
  red: 'border-l-4 border-l-red-400',
};

function formatCurrency(value: number): string {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  return `₹${value.toLocaleString('en-IN')}`;
}

type SortKey = 'value' | 'probability' | 'closeDate' | 'title';
type SortDir = 'asc' | 'desc';

export function DealListPage(): React.ReactElement {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('value');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const { data: dealsData, isLoading } = useOpportunities(
    statusFilter ? { status: statusFilter } : undefined,
  );
  const rawDeals: Opportunity[] =
    (dealsData as unknown as { items?: Opportunity[] } | undefined)?.items ?? [];

  const filtered = rawDeals
    .filter((d) => !search || d.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'value') cmp = a.value - b.value;
      else if (sortKey === 'probability') cmp = a.probability - b.probability;
      else if (sortKey === 'closeDate')
        cmp = new Date(a.closeDate ?? 0).getTime() - new Date(b.closeDate ?? 0).getTime();
      else cmp = a.title.localeCompare(b.title);
      return sortDir === 'desc' ? -cmp : cmp;
    });

  function toggleSort(key: SortKey): void {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
  }

  useSetHeaderActions(
    <div className="flex items-center gap-2">
      <input
        type="text"
        placeholder="Search deals..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="input input-bordered input-sm w-48 text-[13px]"
      />
      <button
        className="btn btn-sm bg-[#507d2a] text-white hover:bg-[#3e6020] border-none"
        onClick={() => navigate('/pipeline/deals/new')}
      >
        + New Deal
      </button>
      <button className="btn btn-sm btn-outline" onClick={() => navigate('/pipeline')}>
        Kanban
      </button>
    </div>,
    [navigate, search],
  );

  return (
    <PageShell title="Deals" subtitle="All opportunities across pipelines">
      {/* Filters */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {STATUS_OPTIONS.map((s) => (
          <button
            key={s || 'all'}
            onClick={() => setStatusFilter(s)}
            className={cn(
              'btn btn-xs rounded-full',
              statusFilter === s
                ? 'bg-[#507d2a] text-white border-none'
                : 'btn-outline text-gray-600',
            )}
          >
            {s || 'All'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-40">
          <span className="loading loading-spinner loading-md text-[#507d2a]" />
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full text-[13px]" data-testid="deal-list-table">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-left">
                <th
                  className="px-4 py-3 font-semibold cursor-pointer select-none"
                  onClick={() => toggleSort('title')}
                >
                  Deal {sortKey === 'title' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th
                  className="px-4 py-3 font-semibold cursor-pointer select-none"
                  onClick={() => toggleSort('value')}
                >
                  Value {sortKey === 'value' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th
                  className="px-4 py-3 font-semibold cursor-pointer select-none"
                  onClick={() => toggleSort('probability')}
                >
                  Prob% {sortKey === 'probability' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th
                  className="px-4 py-3 font-semibold cursor-pointer select-none"
                  onClick={() => toggleSort('closeDate')}
                >
                  Close Date {sortKey === 'closeDate' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Age</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-400">
                    No deals found.
                  </td>
                </tr>
              )}
              {filtered.map((opp) => {
                const pc = opp.colorMeta?.priority_color ?? 'green';
                return (
                  <tr
                    key={opp.id}
                    className={cn(
                      'border-t border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors',
                      PRIORITY_ROW_BORDER[pc] ?? '',
                    )}
                    onClick={() => navigate(`/pipeline/deals/${opp.id}`)}
                    data-testid={`deal-row-${opp.id}`}
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">{opp.title}</td>
                    <td className="px-4 py-3 font-bold text-[#507d2a]">
                      {formatCurrency(opp.value)}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{opp.probability}%</td>
                    <td className="px-4 py-3 text-gray-500">
                      {opp.closeDate
                        ? new Date(opp.closeDate).toLocaleDateString('en-IN')
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[11px] font-semibold',
                          STATUS_BADGE[opp.status] ?? 'bg-gray-100 text-gray-600',
                        )}
                        data-testid={`status-badge-${opp.id}`}
                      >
                        {opp.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[11px] font-semibold',
                          opp.colorMeta?.age_bucket === 'stale'
                            ? 'bg-red-100 text-red-700'
                            : opp.colorMeta?.age_bucket === 'aging'
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-green-100 text-green-700',
                        )}
                        data-testid={`age-badge-${opp.id}`}
                      >
                        {opp.colorMeta?.age_bucket ?? 'fresh'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </PageShell>
  );
}
