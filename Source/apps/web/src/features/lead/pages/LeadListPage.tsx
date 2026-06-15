/**
 * LEAD-11 · Lead list page.
 * Mirrors 02-leads.html: KPI cards, filters, status badges, Add Lead CTA.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useLeads, useLeadStats, useDeleteLead } from '../hooks/use-leads';
import { cn } from '../../../lib/cn';
import type { Lead } from '../api/lead-api';

// ── Constants ────────────────────────────────────────────────────────────────
const STATUS_COLORS: Record<string, string> = {
  NEW: 'bg-blue-100 text-blue-700',
  CONTACTED: 'bg-yellow-100 text-yellow-700',
  QUALIFIED: 'bg-green-100 text-green-700',
  MQL: 'bg-purple-100 text-purple-700',
  SQL: 'bg-indigo-100 text-indigo-700',
  CONVERTED: 'bg-emerald-100 text-emerald-700',
  DISQUALIFIED: 'bg-red-100 text-red-700',
  NURTURING: 'bg-orange-100 text-orange-700',
};

const SOURCE_LABELS: Record<string, string> = {
  WEBSITE: 'Website',
  REFERRAL: 'Referral',
  COLD_CALL: 'Cold Call',
  EMAIL_CAMPAIGN: 'Email',
  SOCIAL_MEDIA: 'Social',
  TRADE_SHOW: 'Trade Show',
  PARTNER: 'Partner',
  INBOUND: 'Inbound',
  OTHER: 'Other',
};

const STATUS_OPTIONS = ['', 'NEW', 'CONTACTED', 'QUALIFIED', 'MQL', 'SQL', 'CONVERTED', 'DISQUALIFIED', 'NURTURING'];
const SOURCE_OPTIONS = ['', ...Object.keys(SOURCE_LABELS)];

// ── Score pill ────────────────────────────────────────────────────────────────
function ScorePill({ score }: { score: number }): React.ReactElement {
  const color =
    score >= 70 ? 'bg-green-100 text-green-700' :
    score >= 40 ? 'bg-yellow-100 text-yellow-700' :
    'bg-gray-100 text-gray-600';
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold', color)}>
      {score}
    </span>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export function LeadListPage(): React.ReactElement {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ status: '', source: '', search: '', page: 1, page_size: 20 });

  const { data, isLoading, isError } = useLeads({
    page: filters.page,
    page_size: filters.page_size,
    status: filters.status || undefined,
    source: filters.source || undefined,
    search: filters.search || undefined,
  });

  const { data: stats } = useLeadStats();
  const deleteMutation = useDeleteLead();

  const leads: Lead[] = data?.items ?? [];
  const total = data?.meta?.total ?? 0;

  // Header actions
  useSetHeaderActions(
    <button
      className="btn btn-sm text-white flex items-center gap-1.5"
      style={{ background: '#507d2a' }}
      onClick={() => navigate('/leads/new')}
    >
      <svg className="w-4 h-4" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
        <path strokeLinecap="round" d="M12 4v16m8-8H4" />
      </svg>
      Add Lead
    </button>,
    [],
  );

  // Compute KPIs from stats
  const statMap = Object.fromEntries((stats ?? []).map((s) => [s.status, s.count]));
  const kpis = [
    { label: 'Total Leads', value: total, color: '#507d2a', bg: '#e9f2e0' },
    { label: 'New', value: statMap['NEW'] ?? 0, color: '#2563eb', bg: '#dbeafe' },
    { label: 'SQL', value: statMap['SQL'] ?? 0, color: '#7c3aed', bg: '#ede9fe' },
    { label: 'Converted', value: statMap['CONVERTED'] ?? 0, color: '#059669', bg: '#d1fae5' },
  ];

  const handleDelete = async (id: string): Promise<void> => {
    if (!confirm('Delete this lead?')) return;
    await deleteMutation.mutateAsync(id);
  };

  return (
    <PageShell title="Leads" subtitle="Manage and qualify your leads">
      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {kpis.map((k) => (
          <div key={k.label} className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center" style={{ background: k.bg }}>
              <span className="text-[15px] font-bold" style={{ color: k.color }}>{String(k.value)[0]}</span>
            </div>
            <div>
              <p className="text-[20px] font-bold text-gray-900">{k.value}</p>
              <p className="text-[11px] text-gray-500">{k.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm p-4 mb-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[180px]">
          <label className="text-[12px] text-gray-500 mb-1 block">Search</label>
          <input
            className="input input-sm input-bordered w-full"
            placeholder="Name, email, company…"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
          />
        </div>
        <div>
          <label className="text-[12px] text-gray-500 mb-1 block">Status</label>
          <select
            className="select select-sm select-bordered"
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
          >
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s || 'All statuses'}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[12px] text-gray-500 mb-1 block">Source</label>
          <select
            className="select select-sm select-bordered"
            value={filters.source}
            onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value, page: 1 }))}
          >
            {SOURCE_OPTIONS.map((s) => <option key={s} value={s}>{SOURCE_LABELS[s] ?? 'All sources'}</option>)}
          </select>
        </div>
        <button
          className="btn btn-sm btn-ghost"
          onClick={() => setFilters({ status: '', source: '', search: '', page: 1, page_size: 20 })}
        >
          Clear
        </button>
        <button
          className="btn btn-sm ml-auto text-white"
          style={{ background: '#507d2a' }}
          onClick={() => navigate('/leads/kanban')}
        >
          Kanban
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        {isLoading && (
          <div className="p-10 text-center text-gray-400">Loading leads…</div>
        )}
        {isError && (
          <div className="p-10 text-center text-red-500">Failed to load leads.</div>
        )}
        {!isLoading && !isError && leads.length === 0 && (
          <div className="p-10 text-center text-gray-400">No leads found. Add your first lead!</div>
        )}
        {leads.length > 0 && (
          <div className="overflow-x-auto">
            <table className="table table-sm w-full">
              <thead>
                <tr className="text-[12px] text-gray-500 border-b border-gray-100">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Score</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4" />
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr
                    key={lead.id}
                    className="border-b border-gray-50 hover:bg-[#f9fbf6] transition-colors cursor-pointer"
                    onClick={() => navigate(`/leads/${lead.id}`)}
                  >
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[13px] text-gray-900">{lead.first_name} {lead.last_name}</p>
                      <p className="text-[11px] text-gray-400">{lead.email}</p>
                    </td>
                    <td className="py-3 px-4 text-[13px] text-gray-700">{lead.company ?? '—'}</td>
                    <td className="py-3 px-4 text-[12px] text-gray-500">{SOURCE_LABELS[lead.source] ?? lead.source}</td>
                    <td className="py-3 px-4">
                      <span className={cn('px-2 py-0.5 rounded-full text-[11px] font-semibold', STATUS_COLORS[lead.status] ?? 'bg-gray-100 text-gray-600')}>
                        {lead.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <ScorePill score={lead.score} />
                    </td>
                    <td className="py-3 px-4 text-[12px] text-gray-400">
                      {new Date(lead.created_at).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          className="btn btn-xs btn-ghost text-blue-600"
                          onClick={() => navigate(`/leads/${lead.id}/edit`)}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-xs btn-ghost text-red-500"
                          onClick={() => void handleDelete(lead.id)}
                        >
                          Del
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {total > filters.page_size && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <p className="text-[12px] text-gray-500">
              Showing {(filters.page - 1) * filters.page_size + 1}–{Math.min(filters.page * filters.page_size, total)} of {total}
            </p>
            <div className="flex gap-1">
              <button
                className="btn btn-xs btn-ghost"
                disabled={filters.page === 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
              >
                Prev
              </button>
              <button
                className="btn btn-xs btn-ghost"
                disabled={filters.page * filters.page_size >= total}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
