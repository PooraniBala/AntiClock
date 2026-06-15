/**
 * PIPE-14: Deal Detail — timeline of activities, notes, stage history.
 */
import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useDeal } from '../hooks/usePipeline';
import { cn } from '../../../lib/cn';
import type { Opportunity, StageHistory } from '../api/pipelineApi';

function formatCurrency(value: number): string {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  return `₹${value.toLocaleString('en-IN')}`;
}

const STATUS_BADGE: Record<string, string> = {
  OPEN: 'bg-blue-100 text-blue-700',
  WON: 'bg-green-100 text-green-700',
  LOST: 'bg-red-100 text-red-700',
  ON_HOLD: 'bg-yellow-100 text-yellow-700',
};

export function DealDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data, isLoading } = useDeal(id ?? '');
  const opp = data as unknown as Opportunity | undefined;

  useSetHeaderActions(
    <div className="flex items-center gap-2">
      <button
        className="btn btn-sm btn-outline"
        onClick={() => navigate(`/pipeline/deals/${id}/edit`)}
      >
        Edit Deal
      </button>
      <button
        className="btn btn-sm bg-[#507d2a] text-white hover:bg-[#3e6020] border-none"
        onClick={() => navigate(`/pipeline/deals/${id}/proposals/new`)}
      >
        + Proposal
      </button>
    </div>,
    [id, navigate],
  );

  if (isLoading) {
    return (
      <PageShell title="Deal Detail">
        <div className="flex items-center justify-center h-64">
          <span className="loading loading-spinner loading-lg text-[#507d2a]" />
        </div>
      </PageShell>
    );
  }

  if (!opp) {
    return (
      <PageShell title="Deal Not Found">
        <p className="text-gray-500 text-center py-10">Deal not found or was deleted.</p>
      </PageShell>
    );
  }

  const stageHistory: StageHistory[] = opp.stageHistory ?? [];

  return (
    <PageShell title={opp.title} subtitle={`${opp.status} · ${formatCurrency(opp.value)}`}>
      <div className="flex gap-5 flex-col lg:flex-row">
        {/* Main */}
        <div className="flex-1 flex flex-col gap-4">
          {/* KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Deal Value', value: formatCurrency(opp.value), color: '#507d2a' },
              { label: 'Win Probability', value: `${opp.probability}%`, color: '#2563eb' },
              {
                label: 'Close Date',
                value: opp.closeDate ? new Date(opp.closeDate).toLocaleDateString('en-IN') : '—',
                color: '#d97706',
              },
              { label: 'Weighted Value', value: formatCurrency(opp.value * opp.probability / 100), color: '#7c3aed' },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white rounded-xl p-4 shadow-sm">
                <p className="text-[11px] text-gray-400 mb-1">{kpi.label}</p>
                <p className="text-[17px] font-bold" style={{ color: kpi.color }}>{kpi.value}</p>
              </div>
            ))}
          </div>

          {/* Stage History Timeline */}
          <div className="bg-white rounded-xl shadow-sm p-5" data-testid="stage-timeline">
            <h3 className="text-[14px] font-semibold text-gray-800 mb-4">Stage History</h3>
            {stageHistory.length === 0 ? (
              <p className="text-[13px] text-gray-400">No stage transitions recorded yet.</p>
            ) : (
              <div className="relative">
                <div className="absolute left-3 top-0 bottom-0 w-px bg-gray-100" />
                <div className="flex flex-col gap-3">
                  {stageHistory.map((h, idx) => (
                    <div key={h.id} className="flex items-start gap-3 pl-8 relative" data-testid={`stage-history-${h.id}`}>
                      <div
                        className="absolute left-1.5 w-3 h-3 rounded-full border-2 border-white bg-[#507d2a]"
                        style={{ top: 3 }}
                      />
                      <div>
                        <p className="text-[13px] font-medium text-gray-800">
                          Moved to stage
                          {idx === 0 ? ' (initial)' : ''}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {new Date(h.enteredAt).toLocaleString('en-IN')}
                          {h.exitedAt ? ` → ${new Date(h.exitedAt).toLocaleString('en-IN')}` : ' (current)'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {opp.description && (
            <div className="bg-white rounded-xl shadow-sm p-5">
              <h3 className="text-[14px] font-semibold text-gray-800 mb-2">Description</h3>
              <p className="text-[13px] text-gray-600 leading-relaxed">{opp.description}</p>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="w-full lg:w-72 flex flex-col gap-4">
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="text-[13px] font-semibold text-gray-700 mb-3">Deal Info</h3>
            <dl className="flex flex-col gap-2 text-[12px]">
              {[
                { label: 'Status', value: (
                  <span className={cn('px-2 py-0.5 rounded-full text-[11px] font-semibold', STATUS_BADGE[opp.status] ?? 'bg-gray-100 text-gray-600')}>
                    {opp.status}
                  </span>
                )},
                { label: 'Pipeline', value: opp.pipelineId ?? '—' },
                { label: 'Service Type', value: opp.serviceType ?? '—' },
                { label: 'Currency', value: opp.currency },
                { label: 'Created', value: new Date(opp.createdAt).toLocaleDateString('en-IN') },
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-2">
                  <dt className="text-gray-400 flex-shrink-0">{row.label}</dt>
                  <dd className="text-gray-800 font-medium text-right">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <button
            className="btn btn-outline btn-sm w-full"
            onClick={() => navigate(`/pipeline/deals/${id}/proposals`)}
          >
            View Proposals
          </button>
        </div>
      </div>
    </PageShell>
  );
}
