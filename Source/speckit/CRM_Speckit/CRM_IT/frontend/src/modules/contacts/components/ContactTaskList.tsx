import React, { useEffect, useState } from 'react';
import { contactsApi, ContactTask, PaginatedResult } from '../services/contacts.api';

const PRIORITY_COLORS: Record<string, string> = {
  HIGH: '#fed7d7',
  MEDIUM: '#fefcbf',
  LOW: '#c6f6d5',
};

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  OPEN: { bg: '#ebf8ff', color: '#2b6cb0' },
  OVERDUE: { bg: '#fff5f5', color: '#c53030' },
  COMPLETE: { bg: '#f0fff4', color: '#276749' },
};

interface Props {
  contactId: string;
  currentUserId?: string;
  currentUserRole?: string;
}

export function ContactTaskList({ contactId, currentUserId, currentUserRole }: Props) {
  const [result, setResult] = useState<PaginatedResult<ContactTask> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    due_date: '',
    priority: 'MEDIUM',
    assignee_id: currentUserId ?? '',
  });

  async function load() {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {};
      if (statusFilter !== 'all') params.status = statusFilter;
      const data = await contactsApi.listTasks(contactId, params);
      setResult(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [contactId, statusFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await contactsApi.createTask(contactId, {
        title: form.title,
        description: form.description || undefined,
        due_date: new Date(form.due_date).toISOString(),
        priority: form.priority as any,
        assignee_id: form.assignee_id,
      } as any);
      setShowCreate(false);
      setForm({ title: '', description: '', due_date: '', priority: 'MEDIUM', assignee_id: currentUserId ?? '' });
      load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleComplete(task: ContactTask) {
    try {
      await contactsApi.updateTask(contactId, task.id, { status: 'COMPLETE' as any });
      load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['all', 'OPEN', 'OVERDUE', 'COMPLETE'] as const).map((s) => (
            <button key={s} onClick={() => setStatusFilter(s)}
              style={{ padding: '4px 12px', borderRadius: 16, border: '1px solid #e2e8f0', cursor: 'pointer',
                background: statusFilter === s ? '#3182ce' : '#fff', color: statusFilter === s ? '#fff' : '#4a5568', fontSize: 13 }}>
              {s === 'all' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <button onClick={() => setShowCreate(!showCreate)}
          style={{ padding: '6px 14px', background: '#3182ce', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
          {showCreate ? 'Cancel' : '+ New Task'}
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} style={{ background: '#f7fafc', padding: 16, borderRadius: 8, marginBottom: 16, border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Title *</label>
              <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required
                style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e0', borderRadius: 4 }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Due Date *</label>
              <input type="datetime-local" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} required
                style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e0', borderRadius: 4 }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Priority</label>
              <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e0', borderRadius: 4 }}>
                {['HIGH', 'MEDIUM', 'LOW'].map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <button type="submit" disabled={loading} style={{ padding: '6px 16px', background: '#38a169', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
              Create Task
            </button>
          </div>
        </form>
      )}

      {error && <div style={{ color: '#e53e3e', marginBottom: 8 }}>{error}</div>}
      {loading && <div>Loading…</div>}

      {result && (
        result.data.length === 0 ? (
          <p style={{ color: '#a0aec0' }}>No tasks found.</p>
        ) : (
          <div>
            {result.data.map((task) => {
              const sc = STATUS_COLORS[task.status] ?? STATUS_COLORS.OPEN;
              return (
                <div key={task.id} style={{ padding: 14, marginBottom: 8, borderRadius: 8, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                      <strong style={{ fontSize: 14 }}>{task.title}</strong>
                      <span style={{ padding: '2px 8px', borderRadius: 12, fontSize: 11, background: sc.bg, color: sc.color }}>{task.status}</span>
                      <span style={{ padding: '2px 8px', borderRadius: 12, fontSize: 11, background: PRIORITY_COLORS[task.priority] ?? '#f7fafc' }}>{task.priority}</span>
                    </div>
                    <div style={{ fontSize: 13, color: '#718096' }}>
                      Due: {new Date(task.due_date).toLocaleString()}
                      {task.completed_at && ` · Completed: ${new Date(task.completed_at).toLocaleString()}`}
                    </div>
                  </div>
                  {task.status !== 'COMPLETE' && (
                    <button onClick={() => handleComplete(task)}
                      style={{ padding: '4px 12px', border: '1px solid #38a169', color: '#38a169', background: '#fff', borderRadius: 4, cursor: 'pointer', fontSize: 13 }}>
                      ✓ Complete
                    </button>
                  )}
                </div>
              );
            })}
            <div style={{ color: '#a0aec0', fontSize: 13, marginTop: 8 }}>{result.meta.total} task{result.meta.total !== 1 ? 's' : ''}</div>
          </div>
        )
      )}
    </div>
  );
}
