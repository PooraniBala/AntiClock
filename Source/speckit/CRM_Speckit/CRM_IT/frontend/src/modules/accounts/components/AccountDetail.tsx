import React, { useState } from 'react';
import { AccountDetail as AccountDetailType, changeAccountStatus, archiveAccount } from '../services/accounts.api';

interface Props {
  account: AccountDetailType;
  token: string;
  userRole: string;
  onRefresh: () => void;
}

const SCORE_COLORS: Record<string, string> = {
  HIGH: '#28a745',
  MEDIUM: '#ffc107',
  LOW: '#dc3545',
};

export default function AccountDetailCard({ account, token, userRole, onRefresh }: Props) {
  const [statusLoading, setStatusLoading] = useState(false);
  const [archiving, setArchiving] = useState(false);

  async function handleStatusChange(e: React.ChangeEvent<HTMLSelectElement>) {
    setStatusLoading(true);
    try {
      await changeAccountStatus(account.id, e.target.value, token);
      onRefresh();
    } catch {
      alert('Failed to change status');
    } finally {
      setStatusLoading(false);
    }
  }

  async function handleArchive() {
    if (!confirm('Archive this account?')) return;
    setArchiving(true);
    try {
      await archiveAccount(account.id, token);
      onRefresh();
    } catch {
      alert('Failed to archive account');
    } finally {
      setArchiving(false);
    }
  }

  const isAdmin = userRole === 'CRM_ADMIN';
  const isAdminOrAm = isAdmin || userRole === 'ACCOUNT_MANAGER';

  return (
    <div style={{ background: '#fff', border: '1px solid #ddd', borderRadius: 8, padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ margin: 0 }}>{account.name}</h2>
          <p style={{ margin: '4px 0', color: '#666' }}>{account.account_type} · {account.industry ?? 'No industry'}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{
            background: SCORE_COLORS[account.engagement_score] ?? '#888',
            color: '#fff', padding: '4px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600,
          }}>
            {account.engagement_score} Engagement
          </span>
          {account.engagement_score === 'LOW' && (
            <span style={{ color: '#dc3545', fontSize: 12 }}>
              ⚠️ Low engagement{account.days_since_last_interaction != null ? ` (${account.days_since_last_interaction}d ago)` : ''}
            </span>
          )}
        </div>
      </div>

      <hr />

      <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 24px' }}>
        <dt>Status</dt>
        <dd>
          {isAdminOrAm ? (
            <select value={account.status} onChange={handleStatusChange} disabled={statusLoading}>
              {account.status !== 'CHURNED' && <option value="ACTIVE">ACTIVE</option>}
              {account.status !== 'CHURNED' && <option value="INACTIVE">INACTIVE</option>}
              {isAdmin && <option value="CHURNED">CHURNED</option>}
              {account.status === 'CHURNED' && <option value="CHURNED">CHURNED</option>}
            </select>
          ) : account.status}
        </dd>

        <dt>Website</dt>
        <dd>{account.website ? <a href={account.website} target="_blank" rel="noreferrer">{account.website}</a> : '—'}</dd>

        <dt>Owner</dt>
        <dd>{account.owner_id}</dd>

        <dt>Employees</dt>
        <dd>{account.employee_count?.toLocaleString() ?? '—'}</dd>

        <dt>Annual Revenue</dt>
        <dd>{account.annual_revenue != null ? `₹${account.annual_revenue.toLocaleString()}` : '—'}</dd>

        <dt>Billing Location</dt>
        <dd>{[account.billing_city, account.billing_state, account.billing_country].filter(Boolean).join(', ') || '—'}</dd>

        <dt>Source</dt>
        <dd>{account.source}</dd>

        <dt>Created</dt>
        <dd>{new Date(account.created_at).toLocaleString()}</dd>

        <dt>Last Updated</dt>
        <dd>{new Date(account.updated_at).toLocaleString()}</dd>

        <dt>Days Since Interaction</dt>
        <dd>{account.days_since_last_interaction != null ? `${account.days_since_last_interaction}d` : 'No interactions'}</dd>
      </dl>

      {isAdmin && !account.archived_at && (
        <div style={{ marginTop: 16 }}>
          <button onClick={handleArchive} disabled={archiving} style={{ background: '#dc3545', color: '#fff', border: 'none', borderRadius: 4, padding: '8px 16px', cursor: 'pointer' }}>
            {archiving ? 'Archiving…' : 'Archive Account'}
          </button>
        </div>
      )}

      {account.archived_at && (
        <div style={{ marginTop: 16, color: '#dc3545' }}>
          Archived on {new Date(account.archived_at).toLocaleDateString()}
        </div>
      )}
    </div>
  );
}
