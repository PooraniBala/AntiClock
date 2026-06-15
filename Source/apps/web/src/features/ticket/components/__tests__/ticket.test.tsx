/**
 * Frontend unit tests for TICK-6 through TICK-9.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

// Mock react-router-dom
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ id: 'ticket-1' }),
  BrowserRouter: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', null, children),
}));

// Mock hooks
const mockUseTickets = vi.fn();
const mockUseTicket = vi.fn();
const mockUseCreateTicket = vi.fn();
const mockUseUpdateTicket = vi.fn();
const mockUseAddTicketNote = vi.fn();
const mockUseTicketNotes = vi.fn();

vi.mock('../../hooks/use-tickets', () => ({
  useTickets: (...args: unknown[]) => mockUseTickets(...args),
  useTicket: (...args: unknown[]) => mockUseTicket(...args),
  useCreateTicket: (...args: unknown[]) => mockUseCreateTicket(...args),
  useUpdateTicket: (...args: unknown[]) => mockUseUpdateTicket(...args),
  useAddTicketNote: (...args: unknown[]) => mockUseAddTicketNote(...args),
  useTicketNotes: (...args: unknown[]) => mockUseTicketNotes(...args),
}));

import { TicketQueuePage } from '../../pages/TicketQueuePage';
import { TicketFormPage } from '../../pages/TicketFormPage';
import { TicketDetailPage } from '../../pages/TicketDetailPage';

const sampleTicket = {
  id: 'ticket-1',
  ticketNumber: 'TKT-0001',
  subject: 'Server is down',
  description: 'Production server not responding',
  status: 'OPEN' as const,
  priority: 'CRITICAL' as const,
  category: 'BUG' as const,
  channel: 'EMAIL' as const,
  resolvedAt: null,
  closedAt: null,
  firstResponseAt: null,
  assigneeId: null,
  accountId: null,
  contactId: null,
  projectId: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  notes: [],
};

const sampleNote = {
  id: 'note-1',
  body: 'Investigating the issue',
  isInternal: false,
  ticketId: 'ticket-1',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

// ── TicketQueuePage tests ─────────────────────────────────────────────────────

describe('TicketQueuePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state', () => {
    mockUseTickets.mockReturnValue({ data: [], isLoading: true });
    render(React.createElement(TicketQueuePage));
    expect(document.querySelector('.loading')).toBeTruthy();
  });

  it('renders ticket rows when data is loaded', () => {
    mockUseTickets.mockReturnValue({ data: [sampleTicket], isLoading: false });
    render(React.createElement(TicketQueuePage));
    expect(screen.getByText('Server is down')).toBeTruthy();
  });

  it('renders empty state when no tickets', () => {
    mockUseTickets.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(TicketQueuePage));
    expect(screen.getByText('No tickets found.')).toBeTruthy();
  });

  it('shows priority badge Critical', () => {
    mockUseTickets.mockReturnValue({ data: [sampleTicket], isLoading: false });
    render(React.createElement(TicketQueuePage));
    expect(screen.getAllByText('Critical').length).toBeGreaterThan(0);
  });

  it('renders filter dropdowns', () => {
    mockUseTickets.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(TicketQueuePage));
    expect(screen.getByTestId('filter-status')).toBeTruthy();
    expect(screen.getByTestId('filter-priority')).toBeTruthy();
  });

  it('changes filter status', async () => {
    mockUseTickets.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(TicketQueuePage));
    const statusFilter = screen.getByTestId('filter-status');
    fireEvent.change(statusFilter, { target: { value: 'OPEN' } });
    expect((statusFilter as HTMLSelectElement).value).toBe('OPEN');
  });
});

// ── TicketFormPage tests ──────────────────────────────────────────────────────

describe('TicketFormPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseCreateTicket.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(sampleTicket),
      isPending: false,
    });
  });

  it('renders subject field', () => {
    render(React.createElement(TicketFormPage));
    expect(screen.getByTestId('ticket-subject')).toBeTruthy();
  });

  it('renders priority cards', () => {
    render(React.createElement(TicketFormPage));
    expect(screen.getByTestId('priority-CRITICAL')).toBeTruthy();
    expect(screen.getByTestId('priority-HIGH')).toBeTruthy();
    expect(screen.getByTestId('priority-MEDIUM')).toBeTruthy();
    expect(screen.getByTestId('priority-LOW')).toBeTruthy();
  });

  it('renders channel pills', () => {
    render(React.createElement(TicketFormPage));
    expect(screen.getByTestId('channel-EMAIL')).toBeTruthy();
    expect(screen.getByTestId('channel-PHONE')).toBeTruthy();
    expect(screen.getByTestId('channel-PORTAL')).toBeTruthy();
  });

  it('shows SLA preview for default priority MEDIUM', () => {
    render(React.createElement(TicketFormPage));
    expect(screen.getByTestId('sla-response')).toBeTruthy();
    expect(screen.getByTestId('sla-resolution')).toBeTruthy();
    expect(screen.getByTestId('sla-response').textContent).toContain('8 hours');
  });

  it('updates SLA preview when priority changes to CRITICAL', async () => {
    render(React.createElement(TicketFormPage));
    const critBtn = screen.getByTestId('priority-CRITICAL');
    fireEvent.click(critBtn);
    await waitFor(() => {
      expect(screen.getByTestId('sla-response').textContent).toContain('1 hour');
    });
  });

  it('shows validation error on empty subject', async () => {
    render(React.createElement(TicketFormPage));
    const submitBtn = screen.getByTestId('submit-btn');
    fireEvent.click(submitBtn);
    await waitFor(() => {
      expect(screen.getByText('Subject is required')).toBeTruthy();
    });
  });

  it('renders category cards', () => {
    render(React.createElement(TicketFormPage));
    expect(screen.getByTestId('category-BUG')).toBeTruthy();
    expect(screen.getByTestId('category-SUPPORT')).toBeTruthy();
    expect(screen.getByTestId('category-FEATURE_REQUEST')).toBeTruthy();
  });
});

// ── TicketDetailPage tests ────────────────────────────────────────────────────

describe('TicketDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseUpdateTicket.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(sampleTicket),
      isPending: false,
    });
    mockUseAddTicketNote.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(sampleNote),
      isPending: false,
    });
  });

  it('renders loading spinner when loading', () => {
    mockUseTicket.mockReturnValue({ data: undefined, isLoading: true });
    mockUseTicketNotes.mockReturnValue({ data: [] });
    render(React.createElement(TicketDetailPage));
    expect(document.querySelector('.loading')).toBeTruthy();
  });

  it('renders ticket subject and number', () => {
    mockUseTicket.mockReturnValue({ data: sampleTicket, isLoading: false });
    mockUseTicketNotes.mockReturnValue({ data: [] });
    render(React.createElement(TicketDetailPage));
    expect(screen.getByText('Server is down')).toBeTruthy();
    expect(screen.getByText('TKT-0001')).toBeTruthy();
  });

  it('renders notes list', () => {
    mockUseTicket.mockReturnValue({ data: sampleTicket, isLoading: false });
    mockUseTicketNotes.mockReturnValue({ data: [sampleNote] });
    render(React.createElement(TicketDetailPage));
    expect(screen.getByText('Investigating the issue')).toBeTruthy();
  });

  it('renders note input and internal toggle', () => {
    mockUseTicket.mockReturnValue({ data: sampleTicket, isLoading: false });
    mockUseTicketNotes.mockReturnValue({ data: [] });
    render(React.createElement(TicketDetailPage));
    expect(screen.getByTestId('note-input')).toBeTruthy();
    expect(screen.getByTestId('internal-toggle')).toBeTruthy();
  });

  it('disables post note button when input is empty', () => {
    mockUseTicket.mockReturnValue({ data: sampleTicket, isLoading: false });
    mockUseTicketNotes.mockReturnValue({ data: [] });
    render(React.createElement(TicketDetailPage));
    const btn = screen.getByTestId('submit-note-btn') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it('renders SLA timer slot', () => {
    mockUseTicket.mockReturnValue({ data: sampleTicket, isLoading: false });
    mockUseTicketNotes.mockReturnValue({ data: [] });
    render(React.createElement(TicketDetailPage));
    expect(screen.getByTestId('sla-timer-slot')).toBeTruthy();
  });

  it('renders status select', () => {
    mockUseTicket.mockReturnValue({ data: sampleTicket, isLoading: false });
    mockUseTicketNotes.mockReturnValue({ data: [] });
    render(React.createElement(TicketDetailPage));
    expect(screen.getByTestId('status-select')).toBeTruthy();
  });

  it('posts a note when submit is clicked', async () => {
    const mutateAsync = vi.fn().mockResolvedValue(sampleNote);
    mockUseAddTicketNote.mockReturnValue({ mutateAsync, isPending: false });
    mockUseTicket.mockReturnValue({ data: sampleTicket, isLoading: false });
    mockUseTicketNotes.mockReturnValue({ data: [] });
    render(React.createElement(TicketDetailPage));

    const input = screen.getByTestId('note-input');
    fireEvent.change(input, { target: { value: 'Working on it now' } });
    fireEvent.click(screen.getByTestId('submit-note-btn'));

    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledWith({ body: 'Working on it now', isInternal: false });
    });
  });
});
