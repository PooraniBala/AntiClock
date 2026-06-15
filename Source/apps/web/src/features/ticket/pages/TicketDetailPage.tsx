/**
 * TICK-9: Ticket Detail page — conversation thread, status update, notes, SLA timer slot.
 */
import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTicket, useUpdateTicket, useAddTicketNote, useTicketNotes } from '../hooks/use-tickets';
import { cn } from '../../../lib/cn';
import type { TicketStatus } from '../api/ticket-api';

const STATUS_OPTIONS: TicketStatus[] = [
  'OPEN',
  'IN_PROGRESS',
  'PENDING_CUSTOMER',
  'RESOLVED',
  'CLOSED',
];

const STATUS_COLORS: Record<TicketStatus, string> = {
  OPEN: 'badge-success text-white',
  IN_PROGRESS: 'badge-warning',
  PENDING_CUSTOMER: 'badge-info text-white',
  RESOLVED: 'bg-gray-200 text-gray-700',
  CLOSED: 'bg-gray-100 text-gray-400',
};

export function TicketDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [noteBody, setNoteBody] = useState('');
  const [isInternal, setIsInternal] = useState(false);

  const { data: ticket, isLoading } = useTicket(id ?? '');
  const { data: notes = [] } = useTicketNotes(id ?? '', true);
  const updateTicket = useUpdateTicket();
  const addNote = useAddTicketNote(id ?? '');

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <span className="loading loading-spinner loading-lg text-[#507d2a]" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="p-6 text-center text-gray-400">Ticket not found.</div>
    );
  }

  const handleStatusChange = async (newStatus: TicketStatus): Promise<void> => {
    await updateTicket.mutateAsync({ id: ticket.id, payload: { status: newStatus } });
  };

  const handleAddNote = async (): Promise<void> => {
    if (!noteBody.trim()) return;
    await addNote.mutateAsync({ body: noteBody.trim(), isInternal });
    setNoteBody('');
    setIsInternal(false);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <button className="btn btn-ghost btn-sm mb-2" onClick={() => navigate('/tickets')}>
            ← Back
          </button>
          <h1 className="text-xl font-bold text-gray-900">{ticket.subject}</h1>
          <p className="text-sm text-gray-500 font-mono mt-0.5">{ticket.ticketNumber}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn('badge badge-md', STATUS_COLORS[ticket.status])}>
            {ticket.status.replace('_', ' ')}
          </span>
          <select
            className="select select-bordered select-sm"
            value={ticket.status}
            onChange={(e) => void handleStatusChange(e.target.value as TicketStatus)}
            data-testid="status-select"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s.replace('_', ' ')}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex gap-6">
        {/* Conversation thread */}
        <div className="flex-1 space-y-4">
          {ticket.description && (
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              <p className="text-xs text-gray-400 mb-1 font-semibold uppercase tracking-wide">Description</p>
              <p className="text-sm text-gray-800 whitespace-pre-wrap">{ticket.description}</p>
            </div>
          )}

          {/* Notes */}
          <div className="space-y-3" data-testid="notes-list">
            {notes.map((note) => (
              <div
                key={note.id}
                className={cn(
                  'rounded-xl border p-4',
                  note.isInternal
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-white border-gray-200 shadow-sm',
                )}
                data-testid={`note-${note.id}`}
              >
                {note.isInternal && (
                  <span className="text-xs font-semibold text-amber-600 bg-amber-100 rounded px-1.5 py-0.5 mb-2 inline-block">
                    Internal Note
                  </span>
                )}
                <p className="text-sm text-gray-800 whitespace-pre-wrap">{note.body}</p>
                <p className="text-xs text-gray-400 mt-2">
                  {new Date(note.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
            ))}
          </div>

          {/* Add note */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm space-y-3">
            <p className="text-sm font-semibold text-gray-700">Add Note</p>
            <textarea
              className="textarea textarea-bordered w-full h-24 text-sm"
              placeholder="Type your note..."
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              data-testid="note-input"
            />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  checked={isInternal}
                  onChange={(e) => setIsInternal(e.target.checked)}
                  data-testid="internal-toggle"
                />
                Internal note (not visible to customer)
              </label>
              <button
                className="btn btn-sm text-white"
                style={{ backgroundColor: '#507d2a' }}
                onClick={() => void handleAddNote()}
                disabled={!noteBody.trim() || addNote.isPending}
                data-testid="submit-note-btn"
              >
                {addNote.isPending ? 'Posting...' : 'Post Note'}
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar — ticket details */}
        <div className="w-64 space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm space-y-3">
            <h3 className="text-sm font-semibold text-gray-700">Details</h3>
            <div>
              <p className="text-xs text-gray-400">Priority</p>
              <p className="text-sm font-medium text-gray-800">{ticket.priority}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Category</p>
              <p className="text-sm font-medium text-gray-800">{ticket.category}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Channel</p>
              <p className="text-sm font-medium text-gray-800">{ticket.channel}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Created</p>
              <p className="text-sm font-medium text-gray-800">
                {new Date(ticket.createdAt).toLocaleDateString('en-IN', {
                  day: 'numeric', month: 'short', year: 'numeric',
                })}
              </p>
            </div>
            {ticket.resolvedAt && (
              <div>
                <p className="text-xs text-gray-400">Resolved</p>
                <p className="text-sm font-medium text-green-700">
                  {new Date(ticket.resolvedAt).toLocaleDateString('en-IN', {
                    day: 'numeric', month: 'short', year: 'numeric',
                  })}
                </p>
              </div>
            )}
          </div>

          {/* SLA timer slot */}
          <div
            className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm"
            data-testid="sla-timer-slot"
          >
            <h3 className="text-sm font-semibold text-gray-700 mb-2">SLA</h3>
            <p className="text-xs text-gray-400 italic">SLA tracking shown here when SLA module is active.</p>
          </div>

          {/* Links */}
          {ticket.accountId && (
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-700 mb-2">Linked</h3>
              <p className="text-xs text-gray-500">Account: {ticket.accountId}</p>
              {ticket.contactId && (
                <p className="text-xs text-gray-500 mt-1">Contact: {ticket.contactId}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
