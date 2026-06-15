/**
 * LEAD-14 · Lead detail page with score breakdown panel + convert button.
 */
import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useLead, useLeadScore, useConvertLead } from '../hooks/use-leads';
import { cn } from '../../../lib/cn';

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

function InfoRow({ label, value }: { label: string; value?: string | null }): React.ReactElement {
  return (
    <div className="flex justify-between py-2 border-b border-gray-50 last:border-0">
      <span className="text-[12px] text-gray-400">{label}</span>
      <span className="text-[13px] text-gray-800 font-medium">{value ?? '—'}</span>
    </div>
  );
}

export function LeadDetailPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [converting, setConverting] = useState(false);

  const { data: lead, isLoading } = useLead(id ?? '');
  const { data: scoreData } = useLeadScore(id ?? '');
  const convertMutation = useConvertLead(id ?? '');

  const handleConvert = async (): Promise<void> => {
    if (!confirm('Convert this lead to Account + Contact + Opportunity?')) return;
    setConverting(true);
    try {
      const result = await convertMutation.mutateAsync({});
      alert(`Converted! Account: ${result.account_id}, Contact: ${result.contact_id}`);
      navigate('/leads');
    } finally {
      setConverting(false);
    }
  };

  useSetHeaderActions(
    <div className="flex gap-2">
      <button className="btn btn-sm btn-ghost" onClick={() => navigate('/leads')}>
        Back
      </button>
      <button
        className="btn btn-sm btn-outline"
        onClick={() => navigate(`/leads/${id}/edit`)}
      >
        Edit
      </button>
      {lead && lead.status !== 'CONVERTED' && (
        <button
          className="btn btn-sm text-white"
          style={{ background: '#507d2a' }}
          onClick={() => void handleConvert()}
          disabled={converting}
        >
          {converting ? 'Converting…' : 'Convert Lead'}
        </button>
      )}
    </div>,
    [lead, converting, id],
  );

  if (isLoading) {
    return (
      <PageShell title="Lead Detail">
        <div className="p-10 text-center text-gray-400">Loading…</div>
      </PageShell>
    );
  }

  if (!lead) {
    return (
      <PageShell title="Lead Detail">
        <div className="p-10 text-center text-gray-400">Lead not found.</div>
      </PageShell>
    );
  }

  const scoreColor =
    lead.score >= 70 ? '#059669' :
    lead.score >= 40 ? '#d97706' : '#6b7280';

  return (
    <PageShell title={`${lead.first_name} ${lead.last_name}`} subtitle={lead.company ?? lead.email}>
      <div className="flex flex-col lg:flex-row gap-5">
        {/* Left: details */}
        <div className="flex-1 flex flex-col gap-4">
          {/* Contact info */}
          <div className="bg-white rounded-xl shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[13px] font-semibold text-gray-700">Contact Information</h3>
              <span className={cn('px-2 py-0.5 rounded-full text-[11px] font-semibold', STATUS_COLORS[lead.status] ?? 'bg-gray-100 text-gray-600')}>
                {lead.status}
              </span>
            </div>
            <InfoRow label="Email" value={lead.email} />
            <InfoRow label="Phone" value={lead.phone} />
            <InfoRow label="Company" value={lead.company} />
            <InfoRow label="Job Title" value={lead.job_title} />
          </div>

          {/* Lead info */}
          <div className="bg-white rounded-xl shadow-sm p-5">
            <h3 className="text-[13px] font-semibold text-gray-700 mb-3">Lead Information</h3>
            <InfoRow label="Source" value={lead.source} />
            <InfoRow label="Stage" value={lead.qualification_stage} />
            <InfoRow label="Estimated Value" value={lead.estimated_value ? `₹${Number(lead.estimated_value).toLocaleString('en-IN')}` : undefined} />
            <InfoRow label="Created" value={new Date(lead.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })} />
            {lead.notes && (
              <div className="mt-3 pt-3 border-t border-gray-50">
                <p className="text-[12px] text-gray-400 mb-1">Notes</p>
                <p className="text-[13px] text-gray-700">{lead.notes}</p>
              </div>
            )}
          </div>

          {/* UTM */}
          {(lead.utm_source || lead.utm_medium || lead.utm_campaign) && (
            <div className="bg-white rounded-xl shadow-sm p-5">
              <h3 className="text-[13px] font-semibold text-gray-700 mb-3">UTM Attribution</h3>
              <InfoRow label="UTM Source" value={lead.utm_source} />
              <InfoRow label="UTM Medium" value={lead.utm_medium} />
              <InfoRow label="UTM Campaign" value={lead.utm_campaign} />
            </div>
          )}
        </div>

        {/* Right: score panel */}
        <div className="w-full lg:w-72 flex flex-col gap-4">
          <div className="bg-white rounded-xl shadow-sm p-5">
            <h3 className="text-[13px] font-semibold text-gray-700 mb-3">Lead Score</h3>
            <div className="flex items-end gap-2 mb-3">
              <span className="text-[42px] font-bold" style={{ color: scoreColor }}>{lead.score}</span>
              <span className="text-gray-400 text-[13px] mb-2">/ 100</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2 mb-4">
              <div
                className="h-2 rounded-full transition-all"
                style={{ width: `${Math.min(lead.score, 100)}%`, background: scoreColor }}
              />
            </div>

            {/* Score breakdown */}
            {scoreData && scoreData.rules.length > 0 && (
              <div>
                <p className="text-[11px] text-gray-400 font-semibold mb-2 uppercase tracking-wide">Score Breakdown</p>
                {scoreData.rules.map((rule, i) => (
                  <div key={i} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                    <div className="flex items-center gap-1.5">
                      <div className={cn('w-1.5 h-1.5 rounded-full', rule.matched ? 'bg-green-500' : 'bg-gray-300')} />
                      <span className="text-[11px] text-gray-600 truncate max-w-[130px]">{rule.rule}</span>
                    </div>
                    <span className={cn('text-[11px] font-semibold', rule.points > 0 ? 'text-green-600' : 'text-gray-400')}>
                      {rule.matched ? `+${rule.points}` : '0'}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {(!scoreData || scoreData.rules.length === 0) && (
              <p className="text-[11px] text-gray-400">No scoring rules configured yet.</p>
            )}
          </div>

          {/* Convert CTA */}
          {lead.status !== 'CONVERTED' && (
            <div className="bg-white rounded-xl shadow-sm p-5 text-center">
              <p className="text-[12px] text-gray-500 mb-3">Ready to convert this lead?</p>
              <button
                className="btn btn-sm w-full text-white"
                style={{ background: '#507d2a' }}
                onClick={() => void handleConvert()}
                disabled={converting}
              >
                {converting ? 'Converting…' : 'Convert to Deal'}
              </button>
            </div>
          )}
          {lead.status === 'CONVERTED' && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
              <p className="text-[13px] font-semibold text-emerald-700">Lead Converted</p>
              {lead.converted_at && (
                <p className="text-[11px] text-emerald-500 mt-1">
                  {new Date(lead.converted_at).toLocaleDateString('en-IN')}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}
