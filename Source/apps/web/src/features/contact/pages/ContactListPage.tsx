/**
 * CONT-7 · Contact list + detail panel.
 * Mirrors 03-contacts.html: contact table, role tags, side detail panel with interaction log.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useContacts, useContact, useDeleteContact, useContactInteractions } from '../hooks/use-contacts';
import { InteractionTimeline } from '../components/InteractionTimeline';
import { cn } from '../../../lib/cn';
import type { Contact } from '../api/contact-api';

// ── Constants ────────────────────────────────────────────────────────────────

const ROLE_COLORS: Record<string, string> = {
  'Decision Maker': 'bg-purple-100 text-purple-700',
  'Influencer': 'bg-blue-100 text-blue-700',
  'End User': 'bg-gray-100 text-gray-600',
  'Technical POC': 'bg-cyan-100 text-cyan-700',
  'Champion': 'bg-green-100 text-green-700',
  'Blocker': 'bg-red-100 text-red-700',
};

// ── Avatar ─────────────────────────────────────────────────────────────────

function Avatar({ contact }: { contact: Contact }): React.ReactElement {
  const initials = `${contact.first_name[0] ?? ''}${contact.last_name[0] ?? ''}`.toUpperCase();
  return (
    <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[12px] font-semibold flex-shrink-0"
      style={{ background: '#507d2a' }}>
      {initials}
    </div>
  );
}

// ── Detail panel ──────────────────────────────────────────────────────────────

function ContactDetailPanel({ contactId, onClose }: { contactId: string; onClose: () => void }): React.ReactElement {
  const navigate = useNavigate();
  const { data: contact, isLoading } = useContact(contactId);
  const { data: interactionData, isLoading: intLoading } = useContactInteractions(contactId);

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center text-gray-400 text-sm">Loading…</div>
    );
  }

  if (!contact) {
    return <div className="p-4 text-red-500 text-sm">Failed to load contact.</div>;
  }

  const primaryAccount = contact.accounts.find((a) => a.is_primary) ?? contact.accounts[0];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between p-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full flex items-center justify-center text-white text-[16px] font-bold"
            style={{ background: '#507d2a' }}>
            {contact.first_name[0]}{contact.last_name[0]}
          </div>
          <div>
            <h3 className="font-bold text-[15px] text-gray-900">{contact.first_name} {contact.last_name}</h3>
            <p className="text-[12px] text-gray-500">{contact.job_title ?? '—'}</p>
            {primaryAccount && (
              <p className="text-[11px] text-[#507d2a] font-medium">{primaryAccount.account_name}</p>
            )}
          </div>
        </div>
        <button className="btn btn-xs btn-ghost" onClick={onClose}>✕</button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Contact info */}
        <div className="space-y-2">
          {contact.email && (
            <div className="flex items-center gap-2 text-[12px]">
              <span className="text-gray-400 w-16 flex-shrink-0">Email</span>
              <a href={`mailto:${contact.email}`} className="text-blue-600 truncate">{contact.email}</a>
            </div>
          )}
          {contact.phone && (
            <div className="flex items-center gap-2 text-[12px]">
              <span className="text-gray-400 w-16 flex-shrink-0">Phone</span>
              <span className="text-gray-700">{contact.phone}</span>
            </div>
          )}
          {contact.mobile && (
            <div className="flex items-center gap-2 text-[12px]">
              <span className="text-gray-400 w-16 flex-shrink-0">Mobile</span>
              <span className="text-gray-700">{contact.mobile}</span>
            </div>
          )}
          {contact.department && (
            <div className="flex items-center gap-2 text-[12px]">
              <span className="text-gray-400 w-16 flex-shrink-0">Dept</span>
              <span className="text-gray-700">{contact.department}</span>
            </div>
          )}
          {contact.linkedin_url && (
            <div className="flex items-center gap-2 text-[12px]">
              <span className="text-gray-400 w-16 flex-shrink-0">LinkedIn</span>
              <a href={contact.linkedin_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 truncate">
                View profile
              </a>
            </div>
          )}
        </div>

        {/* Role tags */}
        {contact.roles.length > 0 && (
          <div>
            <p className="text-[11px] text-gray-400 uppercase font-semibold mb-1">Roles</p>
            <div className="flex flex-wrap gap-1">
              {contact.roles.map((r) => (
                <span
                  key={r.id}
                  className={cn('px-2 py-0.5 rounded-full text-[10px] font-semibold', ROLE_COLORS[r.role] ?? 'bg-gray-100 text-gray-600')}
                >
                  {r.role}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Account associations */}
        {contact.accounts.length > 0 && (
          <div>
            <p className="text-[11px] text-gray-400 uppercase font-semibold mb-1">Accounts</p>
            <div className="space-y-1">
              {contact.accounts.map((a) => (
                <div key={a.id} className="flex items-center gap-2 text-[12px]">
                  <span className="text-gray-700">{a.account_name ?? a.account_id}</span>
                  {a.is_primary && (
                    <span className="px-1.5 py-0.5 bg-green-100 text-green-700 rounded text-[10px] font-semibold">Primary</span>
                  )}
                  {a.role && <span className="text-gray-400">({a.role})</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Interaction timeline */}
        <div>
          <p className="text-[11px] text-gray-400 uppercase font-semibold mb-2">Interaction History</p>
          <InteractionTimeline
            interactions={interactionData?.items ?? []}
            isLoading={intLoading}
          />
        </div>
      </div>

      {/* Footer actions */}
      <div className="p-3 border-t border-gray-100 flex gap-2">
        <button
          className="btn btn-sm flex-1 text-white"
          style={{ background: '#507d2a' }}
          onClick={() => navigate(`/contacts/${contactId}/edit`)}
        >
          Edit Contact
        </button>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function ContactListPage(): React.ReactElement {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ search: '', page: 1, page_size: 20 });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, isLoading, isError } = useContacts({
    page: filters.page,
    page_size: filters.page_size,
    search: filters.search || undefined,
  });

  const deleteMutation = useDeleteContact();
  const contacts: Contact[] = data?.items ?? [];
  const total = data?.meta?.total ?? 0;

  useSetHeaderActions(
    <div className="flex items-center gap-2">
      <input
        className="input input-sm input-bordered"
        placeholder="Search contacts…"
        defaultValue={filters.search}
        onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
      />
      <button
        className="btn btn-sm text-white flex items-center gap-1.5"
        style={{ background: '#507d2a' }}
        onClick={() => navigate('/contacts/new')}
      >
        <svg className="w-4 h-4" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" d="M12 4v16m8-8H4" />
        </svg>
        Add Contact
      </button>
    </div>,
    [],
  );

  const handleDelete = async (id: string): Promise<void> => {
    if (!confirm('Delete this contact?')) return;
    await deleteMutation.mutateAsync(id);
    if (selectedId === id) setSelectedId(null);
  };

  return (
    <PageShell title="Contacts" subtitle="Manage contact records">
      <div className="flex gap-4 h-full">
        {/* Contact table */}
        <div className={cn('flex-1 min-w-0 bg-white rounded-xl shadow-sm overflow-hidden', selectedId && 'hidden md:block')}>
          {isLoading && <div className="p-10 text-center text-gray-400">Loading contacts…</div>}
          {isError && <div className="p-10 text-center text-red-500">Failed to load contacts.</div>}
          {!isLoading && !isError && contacts.length === 0 && (
            <div className="p-10 text-center text-gray-400">No contacts found. Add your first contact!</div>
          )}
          {contacts.length > 0 && (
            <div className="overflow-x-auto">
              <table className="table table-sm w-full">
                <thead>
                  <tr className="text-[12px] text-gray-500 border-b border-gray-100">
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Job Title</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Roles</th>
                    <th className="py-3 px-4">Accounts</th>
                    <th className="py-3 px-4" />
                  </tr>
                </thead>
                <tbody>
                  {contacts.map((contact) => (
                    <tr
                      key={contact.id}
                      data-testid="contact-row"
                      className={cn(
                        'border-b border-gray-50 hover:bg-[#f9fbf6] transition-colors cursor-pointer',
                        selectedId === contact.id && 'bg-[#f0f7e8]',
                      )}
                      onClick={() => setSelectedId(contact.id === selectedId ? null : contact.id)}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Avatar contact={contact} />
                          <div>
                            <p className="font-semibold text-[13px] text-gray-900">
                              {contact.first_name} {contact.last_name}
                            </p>
                            <p className="text-[11px] text-gray-400">{contact.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[13px] text-gray-700">{contact.job_title ?? '—'}</td>
                      <td className="py-3 px-4 text-[12px] text-gray-500">{contact.email}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {contact.roles.slice(0, 2).map((r) => (
                            <span
                              key={r.id}
                              className={cn('px-1.5 py-0.5 rounded-full text-[10px] font-semibold', ROLE_COLORS[r.role] ?? 'bg-gray-100 text-gray-600')}
                            >
                              {r.role}
                            </span>
                          ))}
                          {contact.roles.length > 2 && (
                            <span className="text-[10px] text-gray-400">+{contact.roles.length - 2}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[12px] text-gray-500">
                        {contact.accounts.length > 0
                          ? contact.accounts[0]?.account_name ?? '1 account'
                          : '—'}
                        {contact.accounts.length > 1 && (
                          <span className="text-gray-400"> +{contact.accounts.length - 1}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            className="btn btn-xs btn-ghost text-blue-600"
                            onClick={() => navigate(`/contacts/${contact.id}/edit`)}
                          >
                            Edit
                          </button>
                          <button
                            className="btn btn-xs btn-ghost text-red-500"
                            onClick={() => void handleDelete(contact.id)}
                          >
                            Del
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {total > filters.page_size && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
              <p className="text-[12px] text-gray-500">
                Showing {(filters.page - 1) * filters.page_size + 1}–{Math.min(filters.page * filters.page_size, total)} of {total}
              </p>
              <div className="flex gap-1">
                <button
                  className="btn btn-xs btn-ghost"
                  disabled={filters.page === 1}
                  onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                >
                  Prev
                </button>
                <button
                  className="btn btn-xs btn-ghost"
                  disabled={filters.page * filters.page_size >= total}
                  onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Detail side panel */}
        {selectedId && (
          <div className="w-80 flex-shrink-0 bg-white rounded-xl shadow-sm overflow-hidden flex flex-col"
            data-testid="contact-detail-panel">
            <ContactDetailPanel
              contactId={selectedId}
              onClose={() => setSelectedId(null)}
            />
          </div>
        )}
      </div>
    </PageShell>
  );
}
