/**
 * Frontend unit tests for EPIC-COMM — COMM-8 through COMM-12.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

// ── Mock react-router-dom ─────────────────────────────────────────────────────
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ id: 'template-1' }),
  BrowserRouter: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', null, children),
}));

// ── Mock hooks ────────────────────────────────────────────────────────────────
const mockUseNotifications = vi.fn();
const mockUseMarkRead = vi.fn();
const mockUseMarkAllRead = vi.fn();
const mockUseComments = vi.fn();
const mockUseCreateComment = vi.fn();
const mockUseDeleteComment = vi.fn();
const mockUseEmailTemplates = vi.fn();
const mockUseCreateEmailTemplate = vi.fn();
const mockUseUpdateEmailTemplate = vi.fn();
const mockUseDeleteEmailTemplate = vi.fn();
const mockUsePreviewEmailTemplate = vi.fn();

vi.mock('../../hooks/use-comms', () => ({
  useNotifications: (...args: unknown[]) => mockUseNotifications(...args),
  useMarkRead: (...args: unknown[]) => mockUseMarkRead(...args),
  useMarkAllRead: (...args: unknown[]) => mockUseMarkAllRead(...args),
  useComments: (...args: unknown[]) => mockUseComments(...args),
  useCreateComment: (...args: unknown[]) => mockUseCreateComment(...args),
  useUpdateComment: vi.fn().mockReturnValue({ mutate: vi.fn(), isPending: false }),
  useDeleteComment: (...args: unknown[]) => mockUseDeleteComment(...args),
  useEmailTemplates: (...args: unknown[]) => mockUseEmailTemplates(...args),
  useEmailTemplate: vi.fn().mockReturnValue({ data: undefined, isLoading: false }),
  useCreateEmailTemplate: (...args: unknown[]) => mockUseCreateEmailTemplate(...args),
  useUpdateEmailTemplate: (...args: unknown[]) => mockUseUpdateEmailTemplate(...args),
  useDeleteEmailTemplate: (...args: unknown[]) => mockUseDeleteEmailTemplate(...args),
  usePreviewEmailTemplate: (...args: unknown[]) => mockUsePreviewEmailTemplate(...args),
}));

import { NotificationCenter } from '../NotificationCenter';
import { CommentThread } from '../CommentThread';
import { EmailTemplateManagerPage } from '../../pages/EmailTemplateManagerPage';

// ── Sample data ───────────────────────────────────────────────────────────────

const sampleNotification = {
  id: 'notif-1',
  userId: 'user-1',
  type: 'MENTION',
  title: 'You were mentioned',
  body: '@admin mentioned you',
  isRead: false,
  readAt: null,
  entityType: 'ticket',
  entityId: 'ticket-1',
  createdAt: new Date().toISOString(),
};

const sampleReadNotification = {
  ...sampleNotification,
  id: 'notif-2',
  isRead: true,
  type: 'GENERAL',
  title: 'System update complete',
};

const sampleComment = {
  id: 'comment-1',
  body: 'This is a comment',
  entityType: 'ticket',
  entityId: 'ticket-1',
  authorId: 'user-1',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  deletedAt: null,
};

const sampleTemplate = {
  id: 'template-1',
  name: 'Welcome Email',
  subject: 'Hello {{name}}',
  body: '<p>Dear {{name}},</p>',
  variables: { name: 'string' },
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

// ── NotificationCenter tests (COMM-9) ─────────────────────────────────────────

describe('NotificationCenter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseMarkRead.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockUseMarkAllRead.mockReturnValue({ mutate: vi.fn(), isPending: false });
  });

  it('renders bell button', () => {
    mockUseNotifications.mockReturnValue({ data: { items: [], unreadCount: 0 }, isLoading: false });
    render(React.createElement(NotificationCenter));
    expect(screen.getByTestId('bell-button')).toBeTruthy();
  });

  it('shows unread badge when there are unread notifications', () => {
    mockUseNotifications.mockReturnValue({
      data: { items: [sampleNotification], unreadCount: 1 },
      isLoading: false,
    });
    render(React.createElement(NotificationCenter));
    expect(screen.getByTestId('unread-badge')).toBeTruthy();
    expect(screen.getByTestId('unread-badge').textContent).toBe('1');
  });

  it('does not show badge when no unread notifications', () => {
    mockUseNotifications.mockReturnValue({
      data: { items: [sampleReadNotification], unreadCount: 0 },
      isLoading: false,
    });
    render(React.createElement(NotificationCenter));
    expect(screen.queryByTestId('unread-badge')).toBeNull();
  });

  it('opens dropdown on bell click', async () => {
    mockUseNotifications.mockReturnValue({ data: { items: [], unreadCount: 0 }, isLoading: false });
    render(React.createElement(NotificationCenter));
    fireEvent.click(screen.getByTestId('bell-button'));
    await waitFor(() => {
      expect(screen.getByTestId('notification-dropdown')).toBeTruthy();
    });
  });

  it('shows notifications list in dropdown', async () => {
    mockUseNotifications.mockReturnValue({
      data: { items: [sampleNotification], unreadCount: 1 },
      isLoading: false,
    });
    render(React.createElement(NotificationCenter));
    fireEvent.click(screen.getByTestId('bell-button'));
    await waitFor(() => {
      expect(screen.getByText('You were mentioned')).toBeTruthy();
    });
  });

  it('shows empty state when no notifications', async () => {
    mockUseNotifications.mockReturnValue({ data: { items: [], unreadCount: 0 }, isLoading: false });
    render(React.createElement(NotificationCenter));
    fireEvent.click(screen.getByTestId('bell-button'));
    await waitFor(() => {
      expect(screen.getByTestId('empty-state')).toBeTruthy();
    });
  });

  it('shows mark all read button when unread exist', async () => {
    mockUseNotifications.mockReturnValue({
      data: { items: [sampleNotification], unreadCount: 1 },
      isLoading: false,
    });
    render(React.createElement(NotificationCenter));
    fireEvent.click(screen.getByTestId('bell-button'));
    await waitFor(() => {
      expect(screen.getByTestId('mark-all-read-btn')).toBeTruthy();
    });
  });

  it('calls mark read on notification click', async () => {
    const mutate = vi.fn();
    mockUseMarkRead.mockReturnValue({ mutate, isPending: false });
    mockUseNotifications.mockReturnValue({
      data: { items: [sampleNotification], unreadCount: 1 },
      isLoading: false,
    });
    render(React.createElement(NotificationCenter));
    fireEvent.click(screen.getByTestId('bell-button'));
    await waitFor(() => {
      expect(screen.getByTestId('notification-item-notif-1')).toBeTruthy();
    });
    fireEvent.click(screen.getByTestId('notification-item-notif-1'));
    expect(mutate).toHaveBeenCalledWith('notif-1');
  });
});

// ── CommentThread tests (COMM-10) ─────────────────────────────────────────────

describe('CommentThread', () => {
  const renderThread = (props = {}) =>
    render(
      React.createElement(CommentThread, {
        entityType: 'ticket',
        entityId: 'ticket-1',
        ...props,
      })
    );

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseCreateComment.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockUseDeleteComment.mockReturnValue({ mutate: vi.fn(), isPending: false });
  });

  it('renders comment thread container', () => {
    mockUseComments.mockReturnValue({ data: [], isLoading: false });
    renderThread();
    expect(screen.getByTestId('comment-thread')).toBeTruthy();
  });

  it('shows no-comments empty state', () => {
    mockUseComments.mockReturnValue({ data: [], isLoading: false });
    renderThread();
    expect(screen.getByTestId('no-comments')).toBeTruthy();
  });

  it('renders existing comments', () => {
    mockUseComments.mockReturnValue({ data: [sampleComment], isLoading: false });
    renderThread();
    expect(screen.getByText('This is a comment')).toBeTruthy();
    expect(screen.getByTestId('comment-comment-1')).toBeTruthy();
  });

  it('renders comment input textarea', () => {
    mockUseComments.mockReturnValue({ data: [], isLoading: false });
    renderThread();
    expect(screen.getByTestId('comment-input')).toBeTruthy();
  });

  it('submit button disabled when body is empty', () => {
    mockUseComments.mockReturnValue({ data: [], isLoading: false });
    renderThread();
    const btn = screen.getByTestId('submit-comment-btn') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it('submit button enabled when body has content', async () => {
    mockUseComments.mockReturnValue({ data: [], isLoading: false });
    renderThread();
    const input = screen.getByTestId('comment-input');
    fireEvent.change(input, { target: { value: 'My comment' } });
    await waitFor(() => {
      const btn = screen.getByTestId('submit-comment-btn') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });
  });

  it('calls createComment on submit', async () => {
    const mutate = vi.fn();
    mockUseCreateComment.mockReturnValue({ mutate, isPending: false });
    mockUseComments.mockReturnValue({ data: [], isLoading: false });
    renderThread();

    fireEvent.change(screen.getByTestId('comment-input'), { target: { value: 'Hello!' } });
    fireEvent.click(screen.getByTestId('submit-comment-btn'));

    await waitFor(() => {
      expect(mutate).toHaveBeenCalledWith(
        { body: 'Hello!', entityType: 'ticket', entityId: 'ticket-1' },
        expect.any(Object)
      );
    });
  });

  it('shows mention autocomplete on @trigger', async () => {
    const users = [{ id: 'u-1', name: 'John Doe', email: 'john@example.com' }];
    mockUseComments.mockReturnValue({ data: [], isLoading: false });
    renderThread({ users });

    const input = screen.getByTestId('comment-input');
    fireEvent.change(input, { target: { value: '@jo' } });

    await waitFor(() => {
      expect(screen.getByTestId('mention-autocomplete')).toBeTruthy();
      expect(screen.getByText('John Doe')).toBeTruthy();
    });
  });

  it('inserts mention when suggestion clicked', async () => {
    const users = [{ id: 'u-1', name: 'John Doe', email: 'john@example.com' }];
    mockUseComments.mockReturnValue({ data: [], isLoading: false });
    renderThread({ users });

    const input = screen.getByTestId('comment-input');
    fireEvent.change(input, { target: { value: '@jo' } });

    await waitFor(() => {
      expect(screen.getByTestId('mention-suggestion-u-1')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('mention-suggestion-u-1'));

    await waitFor(() => {
      const textarea = screen.getByTestId('comment-input') as HTMLTextAreaElement;
      expect(textarea.value).toContain('john ');
    });
  });

  it('can delete a comment', async () => {
    const mutate = vi.fn();
    mockUseDeleteComment.mockReturnValue({ mutate, isPending: false });
    mockUseComments.mockReturnValue({ data: [sampleComment], isLoading: false });
    renderThread();

    fireEvent.click(screen.getByTestId('delete-comment-comment-1'));
    expect(mutate).toHaveBeenCalledWith('comment-1');
  });
});

// ── EmailTemplateManagerPage tests (COMM-11) ──────────────────────────────────

describe('EmailTemplateManagerPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseCreateEmailTemplate.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockUseUpdateEmailTemplate.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockUseDeleteEmailTemplate.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockUsePreviewEmailTemplate.mockReturnValue({ mutate: vi.fn(), isPending: false });
  });

  it('renders page title', () => {
    mockUseEmailTemplates.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(EmailTemplateManagerPage));
    expect(screen.getByText('Email Templates')).toBeTruthy();
  });

  it('shows create button', () => {
    mockUseEmailTemplates.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(EmailTemplateManagerPage));
    expect(screen.getByTestId('create-template-btn')).toBeTruthy();
  });

  it('shows empty state when no templates', () => {
    mockUseEmailTemplates.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(EmailTemplateManagerPage));
    expect(screen.getByTestId('no-templates')).toBeTruthy();
  });

  it('renders template cards', () => {
    mockUseEmailTemplates.mockReturnValue({ data: [sampleTemplate], isLoading: false });
    render(React.createElement(EmailTemplateManagerPage));
    expect(screen.getByTestId('template-card-template-1')).toBeTruthy();
    expect(screen.getByText('Welcome Email')).toBeTruthy();
  });

  it('opens form on create click', async () => {
    mockUseEmailTemplates.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(EmailTemplateManagerPage));
    fireEvent.click(screen.getByTestId('create-template-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('template-name')).toBeTruthy();
      expect(screen.getByTestId('template-subject')).toBeTruthy();
      expect(screen.getByTestId('template-body')).toBeTruthy();
    });
  });

  it('save button disabled when fields empty', async () => {
    mockUseEmailTemplates.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(EmailTemplateManagerPage));
    fireEvent.click(screen.getByTestId('create-template-btn'));
    await waitFor(() => {
      const btn = screen.getByTestId('save-template-btn') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });
  });

  it('calls createTemplate on save with filled form', async () => {
    const mutate = vi.fn();
    mockUseCreateEmailTemplate.mockReturnValue({ mutate, isPending: false });
    mockUseEmailTemplates.mockReturnValue({ data: [], isLoading: false });

    render(React.createElement(EmailTemplateManagerPage));
    fireEvent.click(screen.getByTestId('create-template-btn'));

    await waitFor(() => expect(screen.getByTestId('template-name')).toBeTruthy());

    fireEvent.change(screen.getByTestId('template-name'), { target: { value: 'Test' } });
    fireEvent.change(screen.getByTestId('template-subject'), { target: { value: 'Sub' } });
    fireEvent.change(screen.getByTestId('template-body'), { target: { value: 'Body' } });

    await waitFor(() => {
      const btn = screen.getByTestId('save-template-btn') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });

    fireEvent.click(screen.getByTestId('save-template-btn'));

    await waitFor(() => {
      expect(mutate).toHaveBeenCalledWith(
        { name: 'Test', subject: 'Sub', body: 'Body', isActive: true },
        expect.any(Object)
      );
    });
  });

  it('opens edit form with existing data', async () => {
    mockUseEmailTemplates.mockReturnValue({ data: [sampleTemplate], isLoading: false });
    render(React.createElement(EmailTemplateManagerPage));
    fireEvent.click(screen.getByTestId('edit-template-template-1'));
    await waitFor(() => {
      const nameInput = screen.getByTestId('template-name') as HTMLInputElement;
      expect(nameInput.value).toBe('Welcome Email');
    });
  });

  it('calls deleteTemplate on delete click', async () => {
    const mutate = vi.fn();
    mockUseDeleteEmailTemplate.mockReturnValue({ mutate, isPending: false });
    mockUseEmailTemplates.mockReturnValue({ data: [sampleTemplate], isLoading: false });

    render(React.createElement(EmailTemplateManagerPage));
    fireEvent.click(screen.getByTestId('delete-template-template-1'));
    expect(mutate).toHaveBeenCalledWith('template-1');
  });

  it('renders preview render', async () => {
    const mutate = vi.fn((_, { onSuccess }: { onSuccess: (data: { subject: string; body: string }) => void }) => {
      onSuccess({ subject: 'Hello John', body: '<p>Dear John</p>' });
    });
    mockUsePreviewEmailTemplate.mockReturnValue({ mutate, isPending: false });
    mockUseEmailTemplates.mockReturnValue({ data: [sampleTemplate], isLoading: false });

    render(React.createElement(EmailTemplateManagerPage));
    fireEvent.click(screen.getByTestId('edit-template-template-1'));

    await waitFor(() => {
      expect(screen.getByTestId('preview-btn')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('preview-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('preview-result')).toBeTruthy();
      expect(screen.getByText(/Hello John/)).toBeTruthy();
    });
  });
});
