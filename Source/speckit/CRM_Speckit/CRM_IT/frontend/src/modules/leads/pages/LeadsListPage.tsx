import React, { useState } from 'react';
import { LeadKanban } from '../components/LeadKanban';

export function LeadsListPage() {
  const [view, setView] = useState<'kanban' | 'list'>('kanban');

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, padding: '12px 16px', borderBottom: '1px solid #e5e7eb' }}>
        <h2 style={{ margin: 0, flex: 1 }}>Leads</h2>
        <button onClick={() => setView('kanban')} style={{ padding: '6px 14px', background: view === 'kanban' ? '#2563eb' : '#e5e7eb', color: view === 'kanban' ? '#fff' : '#111', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          Kanban
        </button>
        <button onClick={() => setView('list')} style={{ padding: '6px 14px', background: view === 'list' ? '#2563eb' : '#e5e7eb', color: view === 'list' ? '#fff' : '#111', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          List
        </button>
      </div>
      {view === 'kanban' ? <LeadKanban /> : <div style={{ padding: 16, color: '#888' }}>List view — implement with useLeads hook</div>}
    </div>
  );
}
