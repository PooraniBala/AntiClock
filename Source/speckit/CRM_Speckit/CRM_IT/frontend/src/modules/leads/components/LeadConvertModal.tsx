import React, { useState } from 'react';
import { leadsApi, LeadDetail } from '../services/leads.api';

interface LeadConvertModalProps {
  lead: LeadDetail;
  onClose: () => void;
  onSuccess: () => void;
}

export function LeadConvertModal({ lead, onClose, onSuccess }: LeadConvertModalProps) {
  const [form, setForm] = useState({
    account_name: lead.company_name,
    contact_first_name: lead.first_name,
    contact_last_name: lead.last_name,
    contact_email: lead.email,
    opportunity_name: `${lead.company_name} - Deal`,
    opportunity_value: '',
    existing_account_id: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await leadsApi.convert(lead.id, {
        ...form,
        opportunity_value: form.opportunity_value ? Number(form.opportunity_value) : undefined,
        existing_account_id: form.existing_account_id || undefined,
      });
      onSuccess();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string; error?: string } } };
      if (e.response?.data?.error === 'DUPLICATE_ACCOUNT') {
        setError('An account with this name already exists. Please enter the existing account ID below.');
      } else {
        setError(e.response?.data?.message ?? 'Conversion failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: '#fff', borderRadius: 10, padding: 24, minWidth: 400, maxWidth: 500 }}>
        <h3>Convert Lead</h3>
        {error && <div style={{ color: 'red', marginBottom: 10, fontSize: 13 }}>{error}</div>}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {Object.entries(form).map(([field, value]) => (
            <input key={field} placeholder={field.replace(/_/g, ' ')} value={value} onChange={set(field)}
              required={!['opportunity_value', 'existing_account_id'].includes(field)}
              style={{ padding: 8, borderRadius: 4, border: '1px solid #ccc' }} />
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button type="submit" disabled={submitting} style={{ flex: 1, padding: 10, background: '#16a34a', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              {submitting ? 'Converting...' : 'Confirm Conversion'}
            </button>
            <button type="button" onClick={onClose} style={{ flex: 1, padding: 10, background: '#e5e7eb', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
