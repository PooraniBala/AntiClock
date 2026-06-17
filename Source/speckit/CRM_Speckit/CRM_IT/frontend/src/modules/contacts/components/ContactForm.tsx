import React, { useState } from 'react';
import { ContactDetail, CreateContactPayload } from '../services/contacts.api';

interface Props {
  initial?: Partial<ContactDetail>;
  onSubmit: (payload: CreateContactPayload) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
  duplicateError?: { existing_id: string; merge_url: string } | null;
}

const TIMEZONES = ['Asia/Kolkata', 'Asia/Dubai', 'UTC', 'America/New_York', 'Europe/London'];

export function ContactForm({ initial, onSubmit, onCancel, loading, duplicateError }: Props) {
  const [form, setForm] = useState<CreateContactPayload>({
    first_name: initial?.first_name ?? '',
    last_name: initial?.last_name ?? '',
    email: initial?.email ?? '',
    phone: initial?.phone ?? '',
    designation: initial?.designation ?? '',
    linkedin_url: initial?.linkedin_url ?? '',
    timezone: initial?.timezone ?? '',
    notes: initial?.notes ?? '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof CreateContactPayload, string>>>({});

  function validate(): boolean {
    const e: typeof errors = {};
    if (!form.first_name.trim()) e.first_name = 'Required';
    if (!form.last_name.trim()) e.last_name = 'Required';
    if (!form.email.trim()) e.email = 'Required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Invalid email';
    if (form.linkedin_url && !form.linkedin_url.startsWith('https://linkedin.com') && !form.linkedin_url.startsWith('https://www.linkedin.com')) {
      e.linkedin_url = 'Must be a LinkedIn URL';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    await onSubmit(form);
  }

  function field(key: keyof CreateContactPayload, label: string, type = 'text') {
    return (
      <div style={{ marginBottom: 12 }}>
        <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>{label}</label>
        <input
          type={type}
          value={(form[key] as string) ?? ''}
          onChange={(ev) => setForm((f) => ({ ...f, [key]: ev.target.value }))}
          style={{ width: '100%', padding: '6px 8px', border: errors[key] ? '1px solid #e53e3e' : '1px solid #cbd5e0', borderRadius: 4 }}
        />
        {errors[key] && <span style={{ color: '#e53e3e', fontSize: 12 }}>{errors[key]}</span>}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 480 }}>
      {duplicateError && (
        <div style={{ background: '#fff5f5', border: '1px solid #fc8181', borderRadius: 4, padding: 12, marginBottom: 16 }}>
          <strong>Duplicate email detected.</strong>{' '}
          <a href={`/contacts/${duplicateError.existing_id}`}>View existing contact</a> or{' '}
          <button type="button" style={{ color: '#3182ce', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
            Merge
          </button>
        </div>
      )}
      {field('first_name', 'First Name')}
      {field('last_name', 'Last Name')}
      {field('email', 'Email', 'email')}
      {field('phone', 'Phone')}
      {field('designation', 'Designation')}
      {field('linkedin_url', 'LinkedIn URL', 'url')}
      <div style={{ marginBottom: 12 }}>
        <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>Timezone</label>
        <select
          value={form.timezone ?? ''}
          onChange={(ev) => setForm((f) => ({ ...f, timezone: ev.target.value }))}
          style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e0', borderRadius: 4 }}
        >
          <option value="">Select timezone</option>
          {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
        </select>
      </div>
      <div style={{ marginBottom: 12 }}>
        <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>Notes</label>
        <textarea
          value={form.notes ?? ''}
          onChange={(ev) => setForm((f) => ({ ...f, notes: ev.target.value }))}
          rows={3}
          style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e0', borderRadius: 4 }}
        />
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" disabled={loading} style={{ padding: '8px 20px', background: '#3182ce', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
          {loading ? 'Saving…' : initial?.id ? 'Update Contact' : 'Create Contact'}
        </button>
        <button type="button" onClick={onCancel} style={{ padding: '8px 20px', border: '1px solid #cbd5e0', borderRadius: 4, cursor: 'pointer' }}>
          Cancel
        </button>
      </div>
    </form>
  );
}
