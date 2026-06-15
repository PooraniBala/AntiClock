/**
 * PIPE-11: Pipeline Kanban Board
 * Mirror 05-pipeline.html — 5 stage columns, drag-drop, weighted total footer.
 */
import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useOpportunities, usePipelines, useMoveStage } from '../hooks/usePipeline';
import { cn } from '../../../lib/cn';
import type { Opportunity, Stage } from '../api/pipelineApi';

const PRIORITY_COLORS: Record<string, string> = {
  green: 'border-l-4 border-l-green-500',
  yellow: 'border-l-4 border-l-yellow-400',
  orange: 'border-l-4 border-l-orange-400',
  red: 'border-l-4 border-l-red-500',
};

function formatCurrency(value: number): string {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  return `₹${value.toLocaleString('en-IN')}`;
}

interface DealCardProps {
  opp: Opportunity;
  onDragStart: (e: React.DragEvent, opp: Opportunity) => void;
  onClick: (id: string) => void;
}

function DealCard({ opp, onDragStart, onClick }: DealCardProps): React.ReactElement {
  const color = opp.colorMeta?.priority_color ?? 'green';
  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, opp)}
      onClick={() => onClick(opp.id)}
      className={cn(
        'bg-white rounded-xl p-3 shadow-sm cursor-grab active:cursor-grabbing mb-2',
        'hover:shadow-md transition-shadow',
        PRIORITY_COLORS[color] ?? PRIORITY_COLORS.green,
      )}
      data-testid={`deal-card-${opp.id}`}
    >
      <p className="text-[13px] font-semibold text-gray-900 truncate">{opp.title}</p>
      <div className="flex items-center justify-between mt-1.5">
        <span className="text-[12px] font-bold text-[#507d2a]">{formatCurrency(opp.value)}</span>
        <span className="text-[11px] text-gray-400">{opp.probability}%</span>
      </div>
      {opp.closeDate && (
        <p className="text-[11px] text-gray-400 mt-1">
          Close: {new Date(opp.closeDate).toLocaleDateString('en-IN')}
        </p>
      )}
      <div className={cn(
        'mt-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold',
        opp.colorMeta?.age_bucket === 'stale'
          ? 'bg-red-100 text-red-700'
          : opp.colorMeta?.age_bucket === 'aging'
          ? 'bg-yellow-100 text-yellow-700'
          : 'bg-green-100 text-green-700',
      )}>
        {opp.colorMeta?.age_bucket ?? 'fresh'}
      </div>
    </div>
  );
}

interface KanbanColumnProps {
  stage: Stage;
  deals: Opportunity[];
  onDragStart: (e: React.DragEvent, opp: Opportunity) => void;
  onDrop: (e: React.DragEvent, stageId: string) => void;
  onClick: (id: string) => void;
}

function KanbanColumn({ stage, deals, onDragStart, onDrop, onClick }: KanbanColumnProps): React.ReactElement {
  const [isDragOver, setIsDragOver] = useState(false);
  const weightedTotal = deals.reduce((sum, d) => sum + d.value * (d.probability / 100), 0);

  return (
    <div
      className={cn(
        'flex-1 min-w-[200px] max-w-[260px] flex flex-col rounded-xl bg-[#f4f5f0] overflow-hidden',
        isDragOver && 'ring-2 ring-[#507d2a]',
      )}
      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => { setIsDragOver(false); onDrop(e, stage.id); }}
      data-testid={`kanban-column-${stage.id}`}
    >
      {/* Column header */}
      <div className="px-3 py-2.5 bg-white border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {stage.color && (
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: stage.color }} />
          )}
          <span className="text-[13px] font-semibold text-gray-800">{stage.name}</span>
        </div>
        <span className="text-[11px] font-bold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-full">
          {deals.length}
        </span>
      </div>

      {/* Cards */}
      <div className="flex-1 p-2 overflow-y-auto min-h-[100px]">
        {deals.map((opp) => (
          <DealCard key={opp.id} opp={opp} onDragStart={onDragStart} onClick={onClick} />
        ))}
      </div>

      {/* Footer total */}
      <div className="px-3 py-2 bg-white border-t border-gray-100">
        <p className="text-[11px] text-gray-400">Weighted: <span className="font-bold text-gray-700">{formatCurrency(weightedTotal)}</span></p>
      </div>
    </div>
  );
}

export function PipelineKanbanPage(): React.ReactElement {
  const navigate = useNavigate();
  const { data: pipelinesData } = usePipelines();
  const pipelines = (pipelinesData as unknown as { id: string; name: string; stages?: Stage[] }[] | undefined) ?? [];
  const activePipeline = pipelines[0];

  const { data: dealsData, isLoading } = useOpportunities(
    activePipeline ? { pipeline_id: activePipeline.id } : undefined,
  );
  const deals: Opportunity[] = (dealsData as unknown as { items?: Opportunity[] } | undefined)?.items ?? [];
  const moveStage = useMoveStage();

  const stages: Stage[] = activePipeline?.stages ?? [];

  const [draggingOpp, setDraggingOpp] = useState<Opportunity | null>(null);

  const handleDragStart = useCallback((e: React.DragEvent, opp: Opportunity) => {
    setDraggingOpp(opp);
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, stageId: string) => {
      e.preventDefault();
      if (!draggingOpp || draggingOpp.stageId === stageId) return;
      moveStage.mutate({ oppId: draggingOpp.id, stageId });
      setDraggingOpp(null);
    },
    [draggingOpp, moveStage],
  );

  useSetHeaderActions(
    <div className="flex items-center gap-2">
      <button
        className="btn btn-sm bg-[#507d2a] text-white hover:bg-[#3e6020] border-none"
        onClick={() => navigate('/pipeline/deals/new')}
      >
        + New Deal
      </button>
      <button
        className="btn btn-sm btn-outline"
        onClick={() => navigate('/pipeline/deals')}
      >
        List View
      </button>
    </div>,
    [navigate],
  );

  const totalWeighted = deals.reduce((sum, d) => sum + d.value * (d.probability / 100), 0);

  return (
    <PageShell title="Sales Pipeline" subtitle="Drag deals between stages to advance them">
      {/* Pipeline selector */}
      {pipelines.length > 1 && (
        <div className="flex gap-2 mb-4">
          {pipelines.map((p) => (
            <button key={p.id} className="btn btn-sm btn-outline">
              {p.name}
            </button>
          ))}
        </div>
      )}

      {/* Summary strip */}
      <div className="flex items-center gap-6 mb-4 bg-white rounded-xl px-5 py-3 shadow-sm">
        <div>
          <p className="text-[12px] text-gray-400">Total Deals</p>
          <p className="text-[18px] font-bold text-gray-900">{deals.length}</p>
        </div>
        <div className="w-px h-8 bg-gray-100" />
        <div>
          <p className="text-[12px] text-gray-400">Weighted Pipeline</p>
          <p className="text-[18px] font-bold text-[#507d2a]">{formatCurrency(totalWeighted)}</p>
        </div>
        <div className="w-px h-8 bg-gray-100" />
        <div>
          <p className="text-[12px] text-gray-400">Pipeline</p>
          <p className="text-[14px] font-semibold text-gray-700">{activePipeline?.name ?? 'Default'}</p>
        </div>
      </div>

      {/* Kanban board */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <span className="loading loading-spinner loading-lg text-[#507d2a]" />
        </div>
      ) : (
        <div
          className="flex gap-3 overflow-x-auto pb-4"
          style={{ minHeight: '60vh' }}
          data-testid="kanban-board"
        >
          {stages.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-gray-400">
              No stages configured for this pipeline.
            </div>
          ) : (
            stages.map((stage) => (
              <KanbanColumn
                key={stage.id}
                stage={stage}
                deals={deals.filter((d) => d.stageId === stage.id)}
                onDragStart={handleDragStart}
                onDrop={handleDrop}
                onClick={(id) => navigate(`/pipeline/deals/${id}`)}
              />
            ))
          )}
        </div>
      )}
    </PageShell>
  );
}
