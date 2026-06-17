import React, { useEffect, useState } from 'react';
import { useAccounts } from '../hooks/useAccounts';
import AccountForm from '../components/AccountForm';
import { AccountDetail } from '../services/accounts.api';

interface Props {
  token: string;
  onSelectAccount: (id: string) => void;
}

const ACCOUNT_TYPES = ['', 'PROSPECT', 'CUSTOMER', 'PARTNER', 'VENDOR'];
const STATUSES = ['ACTIVE', 'INACTIVE', 'CHURNED'];

export default function AccountsListPage({ token, onSelectAccount }: Props) {
  const { accounts, total, page, loading, error, fetchAccounts } = useAccounts(token);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [currentPage, setCurrentPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    fetchAccounts({ q: q || undefined, account_type: typeFilter || undefined, status: statusFilter, page: currentPage });
  }, [q, typeFilter, statusFilter, currentPage]);

  function handleSaved(_account: AccountDetail) {
    setShowCreate(false);
    fetchAccounts({ q: q || undefined, account_type: typeFilter || undefined, status: statusFilter, page: currentPage });
  }

  if (showCreate) {
    return <AccountForm token={token} onSaved={handleSaved} onCancel={() => setShowCreate(false)} />;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h1>Accounts</h1>
        <button onClick={() => setShowCreate(true)}>+ New Account</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input
          placeholder="Search accounts…"
          value={q}
          onChange={(e) => { setQ(e.target.value); setCurrentPage(1); }}
          style={{ flex: 1 }}
        />
        <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setCurrentPage(1); }}>
          {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{t || 'All Types'}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {error && <div style={{ color: 'red' }}>{error}</div>}
      {loading && <div>Loading…</div>}

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            {['Name', 'Type', 'Industry', 'Status', 'Created'].map((h) => (
              <th key={h} style={{ textAlign: 'left', padding: '8px 12px', borderBottom: '1px solid #ddd' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {accounts.map((a) => (
            <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => onSelectAccount(a.id)}>
              <td style={{ padding: '8px 12px' }}>{a.name}</td>
              <td style={{ padding: '8px 12px' }}>{a.account_type}</td>
              <td style={{ padding: '8px 12px' }}>{a.industry ?? '—'}</td>
              <td style={{ padding: '8px 12px' }}>{a.status}</td>
              <td style={{ padding: '8px 12px' }}>{new Date(a.created_at).toLocaleDateString()}</td>
            </tr>
          ))}
          {accounts.length === 0 && !loading && (
            <tr><td colSpan={5} style={{ padding: 16, textAlign: 'center', color: '#888' }}>No accounts found</td></tr>
          )}
        </tbody>
      </table>

      <div style={{ marginTop: 16, display: 'flex', gap: 8, alignItems: 'center' }}>
        <button disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)}>Previous</button>
        <span>Page {currentPage} · {total} total</span>
        <button disabled={currentPage * 25 >= total} onClick={() => setCurrentPage((p) => p + 1)}>Next</button>
      </div>
    </div>
  );
}
