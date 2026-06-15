/**
 * TICK-7: Ticket Queue page — mirrors 06-tickets.html
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTickets } from '../hooks/use-tickets';
import type { Ticket, TicketStatus, TicketPriority } from '../api/ticket-api';
import { cn } from '../../../lib/cn';

const PRIORITY_CONFIG: Record<TicketPriority, { label: string; cls: string }> = {
  CRITICAL: { label: 'Critical', cls: 'badge-error text-white' },
  HIGH: { label: 'High', cls: 'badge-warning' },
  MEDIUM: { label: 'Medium', cls: 'badge-info text-white' },
  LOW: { label: 'Low', cls: 'bg-gray-100 text-gray-600' },
};

const STATUS_CONFIG: Record<TicketStatus, { label: string; cls: string }> = {
  OPEN: { label: 'Open', cls: 'badge-success text-white' },
  IN_PROGRESS: { label: 'In Progress', cls: 'badge-warning' },
  PENDING_CUSTOMER: { label: 'Pending', cls: 'badge-info text-white' },
  RESOLVED: { label: 'Resolved', cls: 'bg-gray-200 text-gray-700' },
  CLOSED: { label: 'Closed', cls: 'bg-gray-100 text-gray-400' },
  REOPENED: { label: 'Reopened', cls: 'badge-error' },
};

function TicketRow({ ticket }: { ticket: Ticket }): React.ReactElement {
  const navigate = useNavigate();
  const priority = PRIORITY_CONFIG[ticket.priority] ?? { label: ticket.priority, cls: 'badge-ghost' };
  const status = STATUS_CONFIG[ticket.status] ?? { label: ticket.status, cls: 'badge-ghost' };

  return (
    <tr
      className="hover:bg-gray-50 cursor-pointer"
      onClick={() => navigate(`/tickets/${ticket.id}`)}
      data-testid={`ticket-row-${ticket.id}`}
    >
      <td className="py-3 px-4 text-xs font-mono text-gray-500">{ticket.ticketNumber}</td>
      <td className="py-3 px-4">
        <span className="text-sm font-medium text-gray-900 line-clamp-1">{ticket.subject}</span>
      </td>
      <td className="py-3 px-4">
        <span className={cn('badge badge-sm', priority.cls)}>{priority.label}</span>
      </td>
      <td className="py-3 px-4">
        <span className={cn('badge badge-sm', status.cls)}>{status.label}</span>
      </td>
      <td className="py-3 px-4 text-xs text-gray-500">{ticket.channel}</td>
      <td className="py-3 px-4 text-xs text-gray-400">
        {new Date(ticket.createdAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })}
      </td>
      <td className="py-3 px-4">
        {/* SLA countdown slot — populated by SLA module */}
        <span className="text-xs text-gray-300 italic">--</span>
      </td>
    </tr>
  );
}

export function TicketQueuePage(): React.ReactElement {
  const navigate = useNavigate();
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterPriority, setFilterPriority] = useState<string>('');

  const { data: tickets = [], isLoading } = useTickets({
    status: (filterStatus as TicketStatus) || undefined,
    priority: (filterPriority as TicketPriority) || undefined,
  });

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ticket Queue</h1>
          <p className="text-sm text-gray-500 mt-0.5">{tickets.length} tickets</p>
        </div>
        <button
          className="btn btn-sm text-white"
          style={{ backgroundColor: '#507d2a' }}
          onClick={() => navigate('/tickets/new')}
          data-testid="new-ticket-btn"
        >
          + New Ticket
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap" data-testid="ticket-filters">
        <select
          className="select select-bordered select-sm"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          data-testid="filter-status"
        >
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CONFIG).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>

        <select
          className="select select-bordered select-sm"
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          data-testid="filter-priority"
        >
          <option value="">All Priorities</option>
          {Object.entries(PRIORITY_CONFIG).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>

        {(filterStatus || filterPriority) && (
          <button
            className="btn btn-ghost btn-sm text-gray-500"
            onClick={() => { setFilterStatus(''); setFilterPriority(''); }}
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto shadow-sm">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <span className="loading loading-spinner loading-md text-[#507d2a]" />
          </div>
        ) : tickets.length === 0 ? (
          <div className="text-center py-12 text-gray-400">No tickets found.</div>
        ) : (
          <table className="w-full text-sm" data-testid="ticket-table">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs text-gray-500 uppercase tracking-wide">
                <th className="py-3 px-4">Ticket #</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Channel</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4">SLA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {tickets.map((t) => (
                <TicketRow key={t.id} ticket={t} />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
