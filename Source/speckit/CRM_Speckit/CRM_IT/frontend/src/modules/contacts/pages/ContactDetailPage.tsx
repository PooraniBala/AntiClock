import React, { useEffect, useState } from 'react';
import { useContacts } from '../hooks/useContacts';
import { ContactDetailCard } from '../components/ContactDetail';
import { ContactForm } from '../components/ContactForm';
import { ContactActivityTimeline } from '../components/ContactActivityTimeline';
import { ContactTaskList } from '../components/ContactTaskList';
import { CreateContactPayload } from '../services/contacts.api';

interface Props {
  contactId: string;
  currentUserRole?: string;
}

type Tab = 'profile' | 'activities' | 'tasks';

export function ContactDetailPage({ contactId, currentUserRole }: Props) {
  const { selected, loading, error, fetchContact, patchContact, archiveContact } = useContacts();
  const [editing, setEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('profile');

  useEffect(() => {
    fetchContact(contactId);
  }, [contactId]);

  async function handleSave(payload: CreateContactPayload) {
    await patchContact(contactId, payload);
    setEditing(false);
  }

  async function handleArchive(id: string) {
    if (window.confirm('Archive this contact?')) {
      await archiveContact(id);
      await fetchContact(id);
    }
  }

  if (loading && !selected) return <div style={{ padding: 24 }}>Loading…</div>;
  if (error) return <div style={{ padding: 24, color: '#e53e3e' }}>{error}</div>;
  if (!selected) return null;

  const tabs: { id: Tab; label: string }[] = [
    { id: 'profile', label: 'Profile' },
    { id: 'activities', label: 'Activities' },
    { id: 'tasks', label: 'Tasks' },
  ];

  return (
    <div style={{ padding: 24 }}>
      <a href="/contacts" style={{ color: '#3182ce', textDecoration: 'none', fontSize: 14 }}>← Back to Contacts</a>

      <div style={{ marginTop: 16 }}>
        {editing ? (
          <ContactForm
            initial={selected}
            onSubmit={handleSave}
            onCancel={() => setEditing(false)}
            loading={loading}
          />
        ) : (
          <ContactDetailCard
            contact={selected}
            currentUserRole={currentUserRole}
            onEdit={() => setEditing(true)}
            onArchive={handleArchive}
          />
        )}
      </div>

      <div style={{ marginTop: 24, borderBottom: '2px solid #e2e8f0', display: 'flex', gap: 0 }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              borderBottom: activeTab === tab.id ? '2px solid #3182ce' : '2px solid transparent',
              color: activeTab === tab.id ? '#3182ce' : '#718096',
              fontWeight: activeTab === tab.id ? 600 : 400,
              marginBottom: -2,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 20 }}>
        {activeTab === 'activities' && <ContactActivityTimeline contactId={contactId} />}
        {activeTab === 'tasks' && <ContactTaskList contactId={contactId} />}
      </div>
    </div>
  );
}
