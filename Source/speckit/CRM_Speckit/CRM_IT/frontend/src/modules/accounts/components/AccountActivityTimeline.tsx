import React, { useEffect, useState } from 'react';
import { getTimeline } from '../services/accounts.api';
import AccountNoteForm from './AccountNoteForm';

interface TimelineEntry {
  source: 'ACCOUNT_NOTE' | 'CONTACT_ACTIVITY';
  id: string;
  occurred_at: string;
  content?: string;
  author_id?: string;
  contact_name?: string;
  interaction_type?: string;
  notes?: string;
  duration_minutes?: number | null;
}

interface Props {
  accountId: string;
  token: string;
}

export default function AccountActivityTimeline({ accountId, token }: Props) {
  const [entries, setEntries] = useState<TimelineEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  async function load(p = 1) {
    setLoading(true);
    try {
      const result = await getTimeline(accountId, token, p);
      setEntries(result.data as TimelineEntry[]);
      setTotal(result.total);
      setPage(p);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(1); }, [accountId]);

  return (
    <div>
      <h3>Notes & Activity</h3>
      <AccountNoteForm accountId={accountId} token={token} onAdded={() => load(1)} />

      {loading && <div style={{ marginTop: 16 }}>Loading…</div>}

      <div style={{ marginTop: 16 }}>
        {entries.map((e) => (
          <div key={e.id} style={{
            border: '1px solid #eee', borderRadius: 6, padding: 12, marginBottom: 8,
            background: e.source === 'ACCOUNT_NOTE' ? '#f8f9fa' : '#fff',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ fontSize: 12, color: '#666', fontWeight: 600 }}>
                {e.source === 'ACCOUNT_NOTE' ? '📝 Account Note' : `📞 ${e.interaction_type ?? 'Activity'}`}
                {e.contact_name ? ` · ${e.contact_name}` : ''}
              </span>
              <span style={{ fontSize: 12, color: '#999' }}>
                {new Date(e.occurred_at).toLocaleString()}
              </span>
            </div>
            <p style={{ margin: 0 }}>
              {e.content ?? e.notes ?? '—'}
              {e.duration_minutes ? ` (${e.duration_minutes} min)` : ''}
            </p>
          </div>
        ))}
        {entries.length === 0 && !loading && (
          <div style={{ color: '#888', textAlign: 'center', padding: 24 }}>No activity yet</div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button disabled={page === 1} onClick={() => load(page - 1)}>Previous</button>
        <span>Page {page} · {total} total</span>
        <button disabled={page * 25 >= total} onClick={() => load(page + 1)}>Next</button>
      </div>
    </div>
  );
}
