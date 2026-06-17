import React, { useState } from 'react';
import { leadsApi } from '../services/leads.api';

const SOURCES = ['WEB_FORM', 'EMAIL', 'LINKEDIN', 'REFERRAL', 'MANUAL'];

interface LeadFormProps {
  onSuccess?: (id: string) => void;
}

export function LeadForm({ onSuccess }: LeadFormProps) {
  const [form, setForm] = useState({
    first_name: '', last_name: '', email: '', phone: '',
    company_name: '', job_title: '', lead_source: 'MANUAL',
    bant_budget: '', bant_authority: '', bant_need: '', bant_timeline: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await leadsApi.create(form);
      onSuccess?.(result.id);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message ?? 'Failed to create lead');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 480, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2>Create Lead</h2>
      {error && <div style={{ color: 'red', fontSize: 13 }}>{error}</div>}
      {['first_name', 'last_name', 'email', 'phone', 'company_name', 'job_title'].map((field) => (
        <input key={field} placeholder={field.replace('_', ' ')} value={(form as Record<string, string>)[field]}
          onChange={set(field)} style={{ padding: 8, borderRadius: 4, border: '1px solid #ccc' }}
          required={['first_name', 'last_name', 'email', 'company_name'].includes(field)} />
      ))}
      <select value={form.lead_source} onChange={set('lead_source')} style={{ padding: 8 }}>
        {SOURCES.map((s) => <option key={s}>{s}</option>)}
      </select>
      <fieldset style={{ border: '1px solid #ddd', borderRadius: 6, padding: 10 }}>
        <legend style={{ fontSize: 13, fontWeight: 600 }}>BANT Qualification</legend>
        {['bant_budget', 'bant_authority', 'bant_timeline'].map((f) => (
          <input key={f} placeholder={f.replace('bant_', '').replace('_', ' ')} value={(form as Record<string, string>)[f]}
            onChange={set(f)} style={{ display: 'block', width: '100%', marginBottom: 6, padding: 6, borderRadius: 4, border: '1px solid #ccc' }} />
        ))}
        <textarea placeholder="Need" value={form.bant_need} onChange={set('bant_need')}
          style={{ width: '100%', padding: 6, borderRadius: 4, border: '1px solid #ccc' }} rows={2} />
      </fieldset>
      <button type="submit" disabled={submitting} style={{ padding: 10, background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
        {submitting ? 'Creating...' : 'Create Lead'}
      </button>
    </form>
  );
}
