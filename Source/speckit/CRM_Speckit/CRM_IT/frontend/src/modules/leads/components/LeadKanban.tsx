import React, { useEffect, useState } from 'react';
import { leadsApi, LeadSummary } from '../services/leads.api';

const STAGES = ['NEW', 'MQL', 'SQL', 'UNQUALIFIED'];

interface KanbanColumn {
  total: number;
  leads: LeadSummary[];
}

type KanbanData = Record<string, KanbanColumn>;

export function LeadKanban() {
  const [kanban, setKanban] = useState<KanbanData>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const data = await leadsApi.kanban({ limit_per_stage: 25 });
      setKanban(data.stages ?? {});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const moveToStage = async (leadId: string, newStage: string) => {
    await leadsApi.update(leadId, { qualification_stage: newStage });
    load();
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div style={{ display: 'flex', gap: 16, overflowX: 'auto', padding: 16 }}>
      {STAGES.map((stage) => {
        const col = kanban[stage] ?? { total: 0, leads: [] };
        return (
          <div key={stage} style={{ minWidth: 240, background: '#f5f5f5', borderRadius: 8, padding: 12 }}>
            <h3 style={{ margin: '0 0 8px' }}>{stage} <span style={{ color: '#888', fontSize: 12 }}>({col.total})</span></h3>
            {col.leads.map((lead) => (
              <div key={lead.id} draggable style={{ background: '#fff', borderRadius: 6, padding: 10, marginBottom: 8, boxShadow: '0 1px 3px rgba(0,0,0,.1)' }}>
                <div style={{ fontWeight: 600 }}>{lead.first_name} {lead.last_name}</div>
                <div style={{ fontSize: 12, color: '#555' }}>{lead.company_name}</div>
                <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Score: {lead.lead_score}</div>
                <div style={{ display: 'flex', gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
                  {STAGES.filter((s) => s !== stage).map((s) => (
                    <button key={s} onClick={() => moveToStage(lead.id, s)} style={{ fontSize: 10, padding: '2px 6px', cursor: 'pointer' }}>
                      → {s}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
