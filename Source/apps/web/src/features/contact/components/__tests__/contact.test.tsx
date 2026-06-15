/**
 * Frontend unit tests for CONT-7, CONT-8, CONT-9.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ id: undefined }),
  NavLink: ({ children, to }: { children: React.ReactNode; to: string }) =>
    React.createElement('a', { href: to }, children),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) =>
    React.createElement('a', { href: to }, children),
  BrowserRouter: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', null, children),
}));

vi.mock('../../../components/layout/PageShell', () => ({
  PageShell: ({ children, title }: { children: React.ReactNode; title: string }) =>
    React.createElement('div', { 'data-testid': 'page-shell' }, [
      React.createElement('h1', { key: 'title' }, title),
      children,
    ]),
}));

vi.mock('../../../hooks/useHeaderActions', () => ({
  useSetHeaderActions: vi.fn(),
  useHeaderActions: () => ({ setActions: vi.fn() }),
  HeaderActionsContext: React.createContext({ setActions: vi.fn() }),
}));

// Hook mocks
const mockUseContacts = vi.fn();
const mockUseContact = vi.fn();
const mockUseDeleteContact = vi.fn();
const mockUseContactInteractions = vi.fn();
const mockUseCreateContact = vi.fn();
const mockUseUpdateContact = vi.fn();

vi.mock('../../hooks/use-contacts', () => ({
  useContacts: (...args: unknown[]) => mockUseContacts(...args),
  useContact: (...args: unknown[]) => mockUseContact(...args),
  useDeleteContact: (...args: unknown[]) => mockUseDeleteContact(...args),
  useContactInteractions: (...args: unknown[]) => mockUseContactInteractions(...args),
  useCreateContact: (...args: unknown[]) => mockUseCreateContact(...args),
  useUpdateContact: (...args: unknown[]) => mockUseUpdateContact(...args),
  useAttachAccount: () => ({ mutateAsync: vi.fn() }),
  useDetachAccount: () => ({ mutateAsync: vi.fn() }),
  useCreateInteraction: () => ({ mutateAsync: vi.fn() }),
}));

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeContact(overrides = {}) {
  return {
    id: 'cont-1',
    first_name: 'Alice',
    last_name: 'Smith',
    email: 'alice@example.com',
    phone: '+91 98765 43210',
    mobile: null,
    job_title: 'CTO',
    department: 'Engineering',
    linkedin_url: null,
    notes: null,
    is_active: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    deleted_at: null,
    accounts: [{ id: 'ca-1', account_id: 'acc-1', account_name: 'Tech Corp', role: null, is_primary: true, created_at: '2024-01-01T00:00:00Z' }],
    roles: [{ id: 'r-1', role: 'Decision Maker', created_at: '2024-01-01T00:00:00Z' }],
    interactions: [],
    ...overrides,
  };
}

function makeInteraction(overrides = {}) {
  return {
    id: 'int-1',
    type: 'CALL' as const,
    subject: 'Discovery call',
    body: 'Discussed Q2 roadmap',
    occurred_at: '2024-06-01T10:00:00Z',
    created_at: '2024-06-01T10:05:00Z',
    contact_id: 'cont-1',
    ...overrides,
  };
}

// ── CONT-7: Contact list page ─────────────────────────────────────────────────

describe('ContactListPage', () => {
  beforeEach(() => {
    mockUseDeleteContact.mockReturnValue({ mutateAsync: vi.fn() });
    mockUseContact.mockReturnValue({ data: null, isLoading: false });
    mockUseContactInteractions.mockReturnValue({ data: null, isLoading: false });
  });

  it('renders loading state', async () => {
    mockUseContacts.mockReturnValue({ data: null, isLoading: true, isError: false });
    const { ContactListPage } = await import('../../pages/ContactListPage');
    render(React.createElement(ContactListPage));
    expect(screen.getByText(/loading contacts/i)).toBeTruthy();
  });

  it('renders empty state', async () => {
    mockUseContacts.mockReturnValue({
      data: { items: [], meta: { total: 0, page: 1, page_size: 20 } },
      isLoading: false,
      isError: false,
    });
    const { ContactListPage } = await import('../../pages/ContactListPage');
    render(React.createElement(ContactListPage));
    expect(screen.getByText(/no contacts found/i)).toBeTruthy();
  });

  it('renders contact rows', async () => {
    mockUseContacts.mockReturnValue({
      data: { items: [makeContact(), makeContact({ id: 'cont-2', first_name: 'Bob', email: 'bob@example.com' })], meta: { total: 2, page: 1, page_size: 20 } },
      isLoading: false,
      isError: false,
    });
    const { ContactListPage } = await import('../../pages/ContactListPage');
    render(React.createElement(ContactListPage));
    const rows = screen.getAllByTestId('contact-row');
    expect(rows).toHaveLength(2);
  });

  it('opens detail panel on row click', async () => {
    const contact = makeContact();
    mockUseContacts.mockReturnValue({
      data: { items: [contact], meta: { total: 1, page: 1, page_size: 20 } },
      isLoading: false,
      isError: false,
    });
    mockUseContact.mockReturnValue({ data: contact, isLoading: false });
    mockUseContactInteractions.mockReturnValue({
      data: { items: [], meta: { total: 0 } },
      isLoading: false,
    });

    const { ContactListPage } = await import('../../pages/ContactListPage');
    render(React.createElement(ContactListPage));
    const row = screen.getByTestId('contact-row');
    fireEvent.click(row);
    expect(screen.getByTestId('contact-detail-panel')).toBeTruthy();
  });
});

// ── CONT-9: InteractionTimeline ───────────────────────────────────────────────

describe('InteractionTimeline', () => {
  it('renders empty state', async () => {
    const { InteractionTimeline } = await import('../InteractionTimeline');
    render(React.createElement(InteractionTimeline, { interactions: [] }));
    expect(screen.getByText(/no interactions/i)).toBeTruthy();
  });

  it('renders ordered interaction items', async () => {
    const interactions = [
      makeInteraction({ id: 'int-1', subject: 'First call' }),
      makeInteraction({ id: 'int-2', type: 'EMAIL', subject: 'Follow-up email', occurred_at: '2024-06-02T10:00:00Z' }),
    ];
    const { InteractionTimeline } = await import('../InteractionTimeline');
    render(React.createElement(InteractionTimeline, { interactions }));
    const items = screen.getAllByTestId('interaction-item');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('First call');
    expect(items[1].textContent).toContain('Follow-up email');
  });

  it('renders loading state', async () => {
    const { InteractionTimeline } = await import('../InteractionTimeline');
    render(React.createElement(InteractionTimeline, { interactions: [], isLoading: true }));
    expect(screen.getByText(/loading interactions/i)).toBeTruthy();
  });

  it('calls onLogInteraction when button clicked', async () => {
    const onLog = vi.fn();
    const { InteractionTimeline } = await import('../InteractionTimeline');
    render(React.createElement(InteractionTimeline, { interactions: [], onLogInteraction: onLog }));
    const btn = screen.getByText(/log first interaction/i);
    fireEvent.click(btn);
    expect(onLog).toHaveBeenCalledOnce();
  });
});

// ── CONT-8: ContactFormPage ───────────────────────────────────────────────────

describe('ContactFormPage', () => {
  beforeEach(() => {
    mockUseContact.mockReturnValue({ data: null, isLoading: false });
    mockUseCreateContact.mockReturnValue({ mutateAsync: vi.fn().mockResolvedValue(makeContact()), isLoading: false });
    mockUseUpdateContact.mockReturnValue({ mutateAsync: vi.fn().mockResolvedValue(makeContact()), isLoading: false });
  });

  it('renders new contact form', async () => {
    const { ContactFormPage } = await import('../../pages/ContactFormPage');
    render(React.createElement(ContactFormPage));
    expect(screen.getByText('New Contact')).toBeTruthy();
    expect(screen.getByPlaceholderText(/first name/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/last name/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/email/i)).toBeTruthy();
  });

  it('shows validation error for empty first name on submit', async () => {
    const { ContactFormPage } = await import('../../pages/ContactFormPage');
    render(React.createElement(ContactFormPage));
    const form = document.getElementById('contact-form') as HTMLFormElement;
    fireEvent.submit(form);
    // Validation errors should appear
    expect(screen.queryByText(/first name is required/i) || screen.queryByText(/required/i)).toBeTruthy();
  });
});
