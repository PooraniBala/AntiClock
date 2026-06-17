import React, { useEffect, useState } from 'react';
import { contactsApi, ContactActivity, PaginatedResult } from '../services/contacts.api';

const TYPE_ICONS: Record<string, string> = {
  EMAIL: '✉',
  CALL: '📞',
  MEETING: '🤝',
  DEMO: '🖥',
  NOTE: '📝',
  SITE_VISIT: '🏢',
  EMAIL_AUTO_LOGGED: '📧',
};

const TYPE_LABELS: Record<string, string> = {
  EMAIL: 'Email',
  CALL: 'Call',
  MEETING: 'Meeting',
  DEMO: 'Demo',
  NOTE: 'Note',
  SITE_VISIT: 'Site Visit',
  EMAIL_AUTO_LOGGED: 'Auto-logged Email',
};

interface Props {
  contactId: string;
}

const CALL_MEETING_TYPES = ['CALL', 'MEETING'];

export function ContactActivityTimeline({ contactId }: Props) {
  const [result, setResult] = useState<PaginatedResult<ContactActivity> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [showLog, setShowLog] = useState(false);
  const [form, setForm] = useState({
    interaction_type: 'NOTE',
    occurred_at: new Date().toISOString().slice(0, 16),
    duration_minutes: '',
    outcome: '',
    detail: '',
  });

  async function load(p = 1) {
    setLoading(true);
    try {
      const data = await contactsApi.listActivities(contactId, { page: p, limit: 25 });
      setResult(data);
      setPage(p);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [contactId]);

  async function handleLog(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload: any = {
        interaction_type: form.interaction_type,
        occurred_at: new Date(form.occurred_at).toISOString(),
        outcome: form.outcome || undefined,
        detail: form.detail || undefined,
      };
      if (CALL_MEETING_TYPES.includes(form.interaction_type) && form.duration_minutes) {
        payload.duration_minutes = parseInt(form.duration_minutes, 10);
      }
      await contactsApi.logActivity(contactId, payload);
      setShowLog(false);
      setForm({ interaction_type: 'NOTE', occurred_at: new Date().toISOString().slice(0, 16), duration_minutes: '', outcome: '', detail: '' });
      load(1);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ margin: 0 }}>Activity Timeline</h3>
        <button onClick={() => setShowLog(!showLog)} style={{ padding: '6px 14px', background: '#3182ce', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
          {showLog ? 'Cancel' : '+ Log Activity'}
        </button>
      </div>

      {showLog && (
        <form onSubmit={handleLog} style={{ background: '#f7fafc', padding: 16, borderRadius: 8, marginBottom: 16, border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Type *</label>
              <select value={form.interaction_type} onChange={e => setForm(f => ({ ...f, interaction_type: e.target.value }))}
                style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e0', borderRadius: 4 }}>
                {Object.keys(TYPE_LABELS).filter(t => t !== 'EMAIL_AUTO_LOGGED').map(t => (
                  <option key={t} value={t}>{TYPE_LABELS[t]}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Occurred At *</label>
              <input type="datetime-local" value={form.occurred_at}
                onChange={e => setForm(f => ({ ...f, occurred_at: e.target.value }))}
                style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e0', borderRadius: 4 }} />
            </div>
            {CALL_MEETING_TYPES.includes(form.interaction_type) && (
              <div>
                <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Duration (min) *</label>
                <input type="number" min={1} value={form.duration_minutes}
                  onChange={e => setForm(f => ({ ...f, duration_minutes: e.target.value }))}
                  style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e0', borderRadius: 4 }} />
              </div>
            )}
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Outcome</label>
              <input type="text" value={form.outcome}
                onChange={e => setForm(f => ({ ...f, outcome: e.target.value }))}
                style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e0', borderRadius: 4 }} />
            </div>
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Notes</label>
            <textarea value={form.detail} onChange={e => setForm(f => ({ ...f, detail: e.target.value }))} rows={3}
              style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e0', borderRadius: 4 }} />
          </div>
          <button type="submit" disabled={loading} style={{ padding: '6px 16px', background: '#38a169', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
            {loading ? 'Saving…' : 'Save Activity'}
          </button>
        </form>
      )}

      {error && <div style={{ color: '#e53e3e', marginBottom: 8 }}>{error}</div>}
      {loading && !showLog && <div>Loading…</div>}

      {result && (
        <>
          {result.data.length === 0 && <p style={{ color: '#a0aec0' }}>No activities yet.</p>}
          <div style={{ position: 'relative' }}>
            {result.data.map((activity, idx) => (
              <div key={activity.id} style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#ebf8ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
                    {TYPE_ICONS[activity.interaction_type] ?? '•'}
                  </div>
                  {idx < result.data.length - 1 && <div style={{ width: 2, flex: 1, background: '#e2e8f0', margin: '4px 0' }} />}
                </div>
                <div style={{ flex: 1, paddingBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                    <strong style={{ fontSize: 14 }}>{TYPE_LABELS[activity.interaction_type]}</strong>
                    <span style={{ fontSize: 12, color: '#a0aec0' }}>{new Date(activity.occurred_at).toLocaleString()}</span>
                  </div>
                  {activity.duration_minutes && <span style={{ fontSize: 12, color: '#718096' }}>{activity.duration_minutes} min · </span>}
                  {activity.outcome && <span style={{ fontSize: 12, color: '#4a5568' }}>{activity.outcome}</span>}
                  {activity.detail && <p style={{ margin: '4px 0 0', fontSize: 13, color: '#4a5568' }}>{activity.detail}</p>}
                </div>
              </div>
            ))}
          </div>

          {result.meta.total_pages > 1 && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button onClick={() => load(page - 1)} disabled={page === 1} style={{ padding: '4px 10px' }}>← Prev</button>
              <span style={{ fontSize: 13 }}>Page {result.meta.page} of {result.meta.total_pages}</span>
              <button onClick={() => load(page + 1)} disabled={page >= result.meta.total_pages} style={{ padding: '4px 10px' }}>Next →</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
