import React from 'react';
import { ContactDetail as ContactDetailType } from '../services/contacts.api';

const ROLE_LABELS: Record<string, string> = {
  DECISION_MAKER: 'Decision Maker',
  INFLUENCER: 'Influencer',
  END_USER: 'End User',
  TECHNICAL_POC: 'Technical POC',
};

interface Props {
  contact: ContactDetailType;
  currentUserRole?: string;
  onEdit?: () => void;
  onArchive?: (id: string) => void;
}

export function ContactDetailCard({ contact, currentUserRole, onEdit, onArchive }: Props) {
  return (
    <div style={{ padding: 24, background: '#fff', borderRadius: 8, border: '1px solid #e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ margin: 0 }}>{contact.first_name} {contact.last_name}</h2>
          {contact.designation && <p style={{ margin: '4px 0', color: '#718096' }}>{contact.designation}</p>}
          <span style={{
            display: 'inline-block',
            padding: '2px 8px',
            borderRadius: 12,
            fontSize: 12,
            background: contact.status === 'ACTIVE' ? '#c6f6d5' : '#fed7d7',
            color: contact.status === 'ACTIVE' ? '#276749' : '#9b2c2c',
          }}>
            {contact.status}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {onEdit && (
            <button onClick={onEdit} style={{ padding: '6px 14px', border: '1px solid #cbd5e0', borderRadius: 4, cursor: 'pointer' }}>
              Edit
            </button>
          )}
          {currentUserRole === 'CRM_ADMIN' && contact.status === 'ACTIVE' && onArchive && (
            <button
              onClick={() => onArchive(contact.id)}
              style={{ padding: '6px 14px', background: '#e53e3e', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}
            >
              Archive
            </button>
          )}
        </div>
      </div>

      <div style={{ marginTop: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Email" value={contact.email} />
        <Field label="Phone" value={contact.phone} />
        <Field label="LinkedIn" value={contact.linkedin_url} link />
        <Field label="Timezone" value={contact.timezone} />
        <Field label="Source" value={contact.source} />
      </div>

      {contact.notes && (
        <div style={{ marginTop: 16 }}>
          <strong>Notes</strong>
          <p style={{ marginTop: 4, color: '#4a5568' }}>{contact.notes}</p>
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <strong>Linked Accounts</strong>
        {contact.accounts.length === 0 ? (
          <p style={{ color: '#a0aec0', fontSize: 14 }}>No accounts linked</p>
        ) : (
          <ul style={{ margin: '8px 0', padding: 0, listStyle: 'none' }}>
            {contact.accounts.map((acc: any) => (
              <li key={acc.account_id ?? acc.id} style={{ padding: '6px 0', borderBottom: '1px solid #f7fafc', display: 'flex', gap: 12, alignItems: 'center' }}>
                <span style={{ fontWeight: 500 }}>{acc.name ?? acc.account_id}</span>
                <span style={{ fontSize: 12, background: '#ebf8ff', color: '#2b6cb0', padding: '2px 8px', borderRadius: 12 }}>
                  {ROLE_LABELS[acc.role_tag] ?? acc.role_tag}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, link }: { label: string; value?: string | null; link?: boolean }) {
  return (
    <div>
      <span style={{ fontSize: 12, color: '#a0aec0', display: 'block' }}>{label}</span>
      {value ? (
        link ? <a href={value} target="_blank" rel="noopener noreferrer">{value}</a> : <span>{value}</span>
      ) : (
        <span style={{ color: '#cbd5e0' }}>—</span>
      )}
    </div>
  );
}
