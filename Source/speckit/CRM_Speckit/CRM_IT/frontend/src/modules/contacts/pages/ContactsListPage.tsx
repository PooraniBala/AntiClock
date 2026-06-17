import React, { useEffect, useState } from 'react';
import { useContacts } from '../hooks/useContacts';
import { ContactForm } from '../components/ContactForm';
import { ContactSummary, CreateContactPayload } from '../services/contacts.api';

export function ContactsListPage() {
  const { list, loading, error, duplicateError, fetchContacts, createContact, clearDuplicateError } = useContacts();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetchContacts({ search, page, limit: 25 });
  }, [search, page]);

  async function handleCreate(payload: CreateContactPayload) {
    const result = await createContact(payload);
    if (result) {
      setShowForm(false);
      fetchContacts({ search, page, limit: 25 });
    }
  }

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ margin: 0 }}>Contacts</h1>
        <button
          onClick={() => { setShowForm(true); clearDuplicateError(); }}
          style={{ padding: '8px 20px', background: '#3182ce', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}
        >
          + New Contact
        </button>
      </div>

      {showForm && (
        <div style={{ marginBottom: 24, padding: 20, background: '#f7fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 16px' }}>Create Contact</h3>
          <ContactForm
            onSubmit={handleCreate}
            onCancel={() => setShowForm(false)}
            loading={loading}
            duplicateError={duplicateError}
          />
        </div>
      )}

      <div style={{ marginBottom: 16 }}>
        <input
          type="text"
          placeholder="Search contacts…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          style={{ padding: '8px 12px', width: 300, border: '1px solid #cbd5e0', borderRadius: 4 }}
        />
      </div>

      {error && <div style={{ color: '#e53e3e', marginBottom: 12 }}>{error}</div>}
      {loading && <div>Loading…</div>}

      {list && (
        <>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f7fafc' }}>
                {['Name', 'Email', 'Designation', 'Status', 'Accounts', ''].map((h) => (
                  <th key={h} style={{ padding: '10px 12px', textAlign: 'left', borderBottom: '2px solid #e2e8f0', fontSize: 13, fontWeight: 600 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.data.map((contact: ContactSummary) => (
                <tr key={contact.id} style={{ borderBottom: '1px solid #f0f4f8' }}>
                  <td style={{ padding: '10px 12px' }}>{contact.first_name} {contact.last_name}</td>
                  <td style={{ padding: '10px 12px', color: '#4a5568' }}>{contact.email}</td>
                  <td style={{ padding: '10px 12px', color: '#718096' }}>{contact.designation ?? '—'}</td>
                  <td style={{ padding: '10px 12px' }}>
                    <span style={{
                      padding: '2px 8px', borderRadius: 12, fontSize: 12,
                      background: contact.status === 'ACTIVE' ? '#c6f6d5' : '#fed7d7',
                      color: contact.status === 'ACTIVE' ? '#276749' : '#9b2c2c',
                    }}>{contact.status}</span>
                  </td>
                  <td style={{ padding: '10px 12px', color: '#718096', fontSize: 13 }}>
                    {contact.accounts.length > 0 ? contact.accounts.map(a => a.name ?? a.id).join(', ') : '—'}
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    <a href={`/contacts/${contact.id}`} style={{ color: '#3182ce', textDecoration: 'none', fontSize: 13 }}>View →</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
            <span style={{ color: '#718096', fontSize: 13 }}>
              {list.meta.total} contact{list.meta.total !== 1 ? 's' : ''}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} style={{ padding: '4px 12px' }}>← Prev</button>
              <span style={{ padding: '4px 8px', fontSize: 13 }}>Page {list.meta.page} of {list.meta.total_pages}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page >= list.meta.total_pages} style={{ padding: '4px 12px' }}>Next →</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
