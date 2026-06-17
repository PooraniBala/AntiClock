import React, { useEffect, useState } from 'react';
import { getAccount, AccountDetail } from '../services/accounts.api';
import AccountDetailCard from '../components/AccountDetail';
import AccountHierarchyTree from '../components/AccountHierarchyTree';
import AccountActivityTimeline from '../components/AccountActivityTimeline';
import AccountDocumentList from '../components/AccountDocumentList';

interface Props {
  accountId: string;
  token: string;
  userRole: string;
  onBack: () => void;
}

type Tab = 'profile' | 'hierarchy' | 'activity' | 'documents';

export default function AccountDetailPage({ accountId, token, userRole, onBack }: Props) {
  const [account, setAccount] = useState<AccountDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('profile');

  async function loadAccount() {
    setLoading(true);
    try {
      const data = await getAccount(accountId, token);
      setAccount(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAccount(); }, [accountId]);

  if (loading) return <div>Loading…</div>;
  if (!account) return <div>Account not found</div>;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'profile', label: 'Profile' },
    { key: 'hierarchy', label: 'Hierarchy' },
    { key: 'activity', label: 'Notes & Activity' },
    { key: 'documents', label: 'Documents' },
  ];

  return (
    <div>
      <button onClick={onBack} style={{ marginBottom: 16 }}>← Back to Accounts</button>

      <div style={{ display: 'flex', gap: 0, borderBottom: '2px solid #ddd', marginBottom: 24 }}>
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            style={{
              padding: '8px 20px', border: 'none', background: 'none', cursor: 'pointer',
              borderBottom: activeTab === t.key ? '2px solid #007bff' : '2px solid transparent',
              color: activeTab === t.key ? '#007bff' : '#333', fontWeight: activeTab === t.key ? 600 : 400,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'profile' && (
        <AccountDetailCard account={account} token={token} userRole={userRole} onRefresh={loadAccount} />
      )}
      {activeTab === 'hierarchy' && (
        <AccountHierarchyTree accountId={accountId} token={token} userRole={userRole} onRefresh={loadAccount} />
      )}
      {activeTab === 'activity' && (
        <AccountActivityTimeline accountId={accountId} token={token} />
      )}
      {activeTab === 'documents' && (
        <AccountDocumentList accountId={accountId} token={token} userRole={userRole} />
      )}
    </div>
  );
}
