/**
 * Component tests for LogActivityModal and NewTaskModal (ACTV-11).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

vi.mock('../../features/activity/api/activity-api', () => ({
  fetchActivities: vi.fn(),
  logActivity: vi.fn(),
  deleteActivity: vi.fn(),
  updateActivity: vi.fn(),
  fetchTasks: vi.fn(),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
  fetchOverdueSummary: vi.fn(),
  fetchCalendarFeed: vi.fn(),
}));

import * as api from '../../features/activity/api/activity-api';
import { LogActivityModal } from '../../features/activity/components/LogActivityModal';
import { NewTaskModal } from '../../features/activity/components/NewTaskModal';

function Wrapper({ children }: { children: React.ReactNode }): React.ReactElement {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(
    QueryClientProvider,
    { client: qc },
    React.createElement(MemoryRouter, null, children)
  );
}

describe('LogActivityModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders modal with form fields', () => {
    const onClose = vi.fn();
    render(React.createElement(LogActivityModal, { onClose }), { wrapper: Wrapper });
    expect(screen.getByText('Log Activity')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Discovery call/i)).toBeInTheDocument();
  });

  it('calls onClose when Cancel is clicked', () => {
    const onClose = vi.fn();
    render(React.createElement(LogActivityModal, { onClose }), { wrapper: Wrapper });
    fireEvent.click(screen.getByText('Cancel'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows validation error when subject is empty on submit', async () => {
    const onClose = vi.fn();
    render(React.createElement(LogActivityModal, { onClose }), { wrapper: Wrapper });
    fireEvent.click(screen.getByText('Log Activity', { selector: 'button[type="submit"]' }));
    await waitFor(() => expect(screen.getByText('Subject is required')).toBeInTheDocument());
  });

  it('submits form with valid data and closes modal', async () => {
    const onClose = vi.fn();
    vi.mocked(api.logActivity).mockResolvedValue({
      id: 'a1',
      type: 'CALL',
      subject: 'Test call',
      occurredAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as api.Activity);

    render(React.createElement(LogActivityModal, { onClose }), { wrapper: Wrapper });

    fireEvent.change(screen.getByPlaceholderText(/Discovery call/i), {
      target: { value: 'Test call' },
    });
    fireEvent.click(screen.getByText('Log Activity', { selector: 'button[type="submit"]' }));

    await waitFor(() => expect(api.logActivity).toHaveBeenCalled());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});

describe('NewTaskModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders modal with task form fields', () => {
    const onClose = vi.fn();
    render(React.createElement(NewTaskModal, { onClose }), { wrapper: Wrapper });
    expect(screen.getByText('New Task')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Send proposal/i)).toBeInTheDocument();
  });

  it('calls onClose when Cancel is clicked', () => {
    const onClose = vi.fn();
    render(React.createElement(NewTaskModal, { onClose }), { wrapper: Wrapper });
    fireEvent.click(screen.getByText('Cancel'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows validation error when title is empty on submit', async () => {
    const onClose = vi.fn();
    render(React.createElement(NewTaskModal, { onClose }), { wrapper: Wrapper });
    fireEvent.click(screen.getByText('Create Task', { selector: 'button[type="submit"]' }));
    await waitFor(() => expect(screen.getByText('Title is required')).toBeInTheDocument());
  });

  it('submits form with valid data and closes modal', async () => {
    const onClose = vi.fn();
    vi.mocked(api.createTask).mockResolvedValue({
      id: 't1',
      title: 'Follow up',
      status: 'TODO',
      priority: 'MEDIUM',
      reminders: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as api.Task);

    render(React.createElement(NewTaskModal, { onClose }), { wrapper: Wrapper });

    fireEvent.change(screen.getByPlaceholderText(/Send proposal/i), {
      target: { value: 'Follow up' },
    });
    fireEvent.click(screen.getByText('Create Task', { selector: 'button[type="submit"]' }));

    await waitFor(() => expect(api.createTask).toHaveBeenCalled());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
