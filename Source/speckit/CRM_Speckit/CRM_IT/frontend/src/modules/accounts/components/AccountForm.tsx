import React, { useState, FormEvent } from 'react';
import { createAccount, patchAccount, AccountDetail } from '../services/accounts.api';

interface Props {
  token: string;
  existing?: AccountDetail;
  onSaved: (account: AccountDetail) => void;
  onCancel: () => void;
}

const ACCOUNT_TYPES = ['PROSPECT', 'CUSTOMER', 'PARTNER', 'VENDOR'];

export default function AccountForm({ token, existing, onSaved, onCancel }: Props) {
  const [name, setName] = useState(existing?.name ?? '');
  const [industry, setIndustry] = useState(existing?.industry ?? '');
  const [accountType, setAccountType] = useState(existing?.account_type ?? 'PROSPECT');
  const [website, setWebsite] = useState(existing?.website ?? '');
  const [billingCity, setBillingCity] = useState(existing?.billing_city ?? '');
  const [billingCountry, setBillingCountry] = useState(existing?.billing_country ?? '');
  const [employeeCount, setEmployeeCount] = useState(existing?.employee_count?.toString() ?? '');
  const [annualRevenue, setAnnualRevenue] = useState(existing?.annual_revenue?.toString() ?? '');
  const [ownerId, setOwnerId] = useState(existing?.owner_id ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setDuplicateWarning(false);

    const payload: Record<string, unknown> = {
      name, industry: industry || undefined,
      account_type: accountType,
      website: website || undefined,
      billing_city: billingCity || undefined,
      billing_country: billingCountry || undefined,
      employee_count: employeeCount ? parseInt(employeeCount) : undefined,
      annual_revenue: annualRevenue ? parseFloat(annualRevenue) : undefined,
      owner_id: ownerId,
    };

    try {
      if (existing) {
        const updated = await patchAccount(existing.id, payload, token);
        onSaved(updated);
      } else {
        const created = await createAccount(payload, token);
        if (created.duplicate_warning) setDuplicateWarning(true);
        onSaved(created);
      }
    } catch (err: unknown) {
      const msg = err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : 'Failed to save account';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2>{existing ? 'Edit Account' : 'New Account'}</h2>

      {duplicateWarning && (
        <div style={{ background: '#fff3cd', padding: 10, borderRadius: 4 }}>
          ⚠️ An account with this name already exists. Created anyway.
        </div>
      )}
      {error && <div style={{ color: 'red' }}>{error}</div>}

      <label>Name *<input required value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>Industry<input value={industry} onChange={(e) => setIndustry(e.target.value)} /></label>
      <label>Type *
        <select value={accountType} onChange={(e) => setAccountType(e.target.value)}>
          {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <label>Website<input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
      <label>Billing City<input value={billingCity} onChange={(e) => setBillingCity(e.target.value)} /></label>
      <label>Billing Country<input value={billingCountry} onChange={(e) => setBillingCountry(e.target.value)} /></label>
      <label>Employee Count<input type="number" min={0} value={employeeCount} onChange={(e) => setEmployeeCount(e.target.value)} /></label>
      <label>Annual Revenue<input type="number" min={0} step={0.01} value={annualRevenue} onChange={(e) => setAnnualRevenue(e.target.value)} /></label>
      <label>Owner ID (UUID) *<input required value={ownerId} onChange={(e) => setOwnerId(e.target.value)} /></label>

      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" disabled={loading}>{loading ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
