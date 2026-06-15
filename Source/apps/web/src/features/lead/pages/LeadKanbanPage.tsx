/**
 * LEAD-13 · Lead Kanban board.
 * Drag-drop qualification stages; persists via qualifyLead mutation.
 */
import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useLeads, useQualifyLead } from '../hooks/use-leads';
import { cn } from '../../../lib/cn';
import type { Lead } from '../api/lead-api';

const STAGES = [
  { key: 'UNQUALIFIED', label: 'Unqualified', color: '#6b7280', bg: '#f3f4f6' },
  { key: 'MQL', label: 'MQL', color: '#7c3aed', bg: '#ede9fe' },
  { key: 'SQL', label: 'SQL', color: '#2563eb', bg: '#dbeafe' },
  { key: 'BANT_QUALIFIED', label: 'BANT Qualified', color: '#059669', bg: '#d1fae5' },
];

const STAGE_TO_STATUS_MAP: Record<string, string> = {
  UNQUALIFIED: 'NEW',
  MQL: 'MQL',
  SQL: 'SQL',
  BANT_QUALIFIED: 'SQL',
};

interface KanbanCardProps {
  lead: Lead;
  onDragStart: (e: React.DragEvent, lead: Lead) => void;
  onClick: () => void;
}

function KanbanCard({ lead, onDragStart, onClick }: KanbanCardProps): React.ReactElement {
  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, lead)}
      onClick={onClick}
      className="bg-white rounded-xl p-3 shadow-sm border border-gray-100 cursor-pointer hover:shadow-md transition-shadow select-none"
    >
      <p className="text-[13px] font-semibold text-gray-900 truncate">
        {lead.first_name} {lead.last_name}
      </p>
      {lead.company && <p className="text-[11px] text-gray-400 truncate">{lead.company}</p>}
      <div className="flex items-center justify-between mt-2">
        <span className="text-[11px] text-gray-400">{lead.source}</span>
        <span
          className={cn(
            'text-[11px] font-semibold px-1.5 py-0.5 rounded-full',
            lead.score >= 70 ? 'bg-green-100 text-green-700' :
            lead.score >= 40 ? 'bg-yellow-100 text-yellow-700' :
            'bg-gray-100 text-gray-500'
          )}
        >
          {lead.score}
        </span>
      </div>
      {lead.estimated_value && (
        <p className="text-[11px] text-gray-500 mt-1">₹{Number(lead.estimated_value).toLocaleString('en-IN')}</p>
      )}
    </div>
  );
}

export function LeadKanbanPage(): React.ReactElement {
  const navigate = useNavigate();
  const { data, isLoading } = useLeads({ page_size: 200 });
  const leads = data?.items ?? [];

  const [draggedLead, setDraggedLead] = useState<Lead | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);

  // We need per-lead mutation; use a shared mutation with dynamic leadId
  const [qualifyingLeadId, setQualifyingLeadId] = useState<string>('');
  const qualifyMutation = useQualifyLead(qualifyingLeadId);

  useSetHeaderActions(
    <div className="flex gap-2">
      <button className="btn btn-sm btn-ghost" onClick={() => navigate('/leads')}>
        List View
      </button>
      <button
        className="btn btn-sm text-white"
        style={{ background: '#507d2a' }}
        onClick={() => navigate('/leads/new')}
      >
        + Add Lead
      </button>
    </div>,
    [],
  );

  const handleDragStart = useCallback((e: React.DragEvent, lead: Lead) => {
    setDraggedLead(lead);
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  const handleDrop = useCallback(
    async (stage: string) => {
      if (!draggedLead) return;
      if (draggedLead.qualification_stage === stage) {
        setDraggedLead(null);
        setDragOverStage(null);
        return;
      }
      setQualifyingLeadId(draggedLead.id);
      try {
        await qualifyMutation.mutateAsync({ stage });
      } catch {
        // error toast would go here
      }
      setDraggedLead(null);
      setDragOverStage(null);
    },
    [draggedLead, qualifyMutation],
  );

  const leadsInStage = (stage: string): Lead[] =>
    leads.filter((l) => l.qualification_stage === stage);

  return (
    <PageShell title="Lead Kanban" subtitle="Drag leads between qualification stages">
      {isLoading && <div className="p-10 text-center text-gray-400">Loading…</div>}
      {!isLoading && (
        <div className="flex gap-4 overflow-x-auto pb-4" style={{ minHeight: 'calc(100vh - 200px)' }}>
          {STAGES.map((stage) => {
            const stageLeads = leadsInStage(stage.key);
            const isOver = dragOverStage === stage.key;
            return (
              <div
                key={stage.key}
                className={cn(
                  'flex-shrink-0 w-64 rounded-xl p-3 transition-colors',
                  isOver ? 'ring-2 ring-offset-1' : '',
                )}
                style={{ background: isOver ? stage.bg : '#f4f5f0', borderColor: stage.color }}
                onDragOver={(e) => { e.preventDefault(); setDragOverStage(stage.key); }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={() => void handleDrop(stage.key)}
              >
                {/* Column header */}
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: stage.color }} />
                    <span className="text-[13px] font-semibold text-gray-800">{stage.label}</span>
                  </div>
                  <span
                    className="text-[11px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: stage.bg, color: stage.color }}
                  >
                    {stageLeads.length}
                  </span>
                </div>

                {/* Cards */}
                <div className="flex flex-col gap-2">
                  {stageLeads.map((lead) => (
                    <KanbanCard
                      key={lead.id}
                      lead={lead}
                      onDragStart={handleDragStart}
                      onClick={() => navigate(`/leads/${lead.id}`)}
                    />
                  ))}
                  {stageLeads.length === 0 && (
                    <div className="text-center text-[12px] text-gray-400 py-8 border-2 border-dashed border-gray-200 rounded-xl">
                      Drop leads here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}
