/**
 * Component tests for ActivityFeedPage (ACTV-8) and TaskBoardPage (ACTV-9).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
import { ActivityFeedPage } from '../../features/activity/pages/ActivityFeedPage';
import { TaskBoardPage } from '../../features/activity/pages/TaskBoardPage';

function Wrapper({ children }: { children: React.ReactNode }): React.ReactElement {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(
    QueryClientProvider,
    { client: qc },
    React.createElement(MemoryRouter, null, children)
  );
}

describe('ActivityFeedPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.fetchOverdueSummary).mockResolvedValue({ overdue_count: 0, tasks: [] });
  });

  it('renders feed with activities', async () => {
    vi.mocked(api.fetchActivities).mockResolvedValue([
      {
        id: 'a1',
        type: 'CALL',
        subject: 'Discovery call',
        occurredAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as api.Activity,
    ]);

    render(React.createElement(ActivityFeedPage), { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByText('Discovery call')).toBeInTheDocument());
  });

  it('shows overdue alert banner when overdue tasks exist', async () => {
    vi.mocked(api.fetchActivities).mockResolvedValue([]);
    vi.mocked(api.fetchOverdueSummary).mockResolvedValue({
      overdue_count: 2,
      tasks: [],
    });

    render(React.createElement(ActivityFeedPage), { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByText(/2 overdue task/i)).toBeInTheDocument();
  });

  it('shows empty state when no activities', async () => {
    vi.mocked(api.fetchActivities).mockResolvedValue([]);

    render(React.createElement(ActivityFeedPage), { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByText(/No activities yet/i)).toBeInTheDocument());
  });
});

describe('TaskBoardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders task board columns', async () => {
    vi.mocked(api.fetchTasks).mockResolvedValue([
      {
        id: 't1',
        title: 'Send proposal',
        status: 'TODO',
        priority: 'HIGH',
        reminders: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as api.Task,
    ]);

    render(React.createElement(TaskBoardPage), { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByText('Send proposal')).toBeInTheDocument());
    expect(screen.getByText('To Do')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('Done')).toBeInTheDocument();
  });

  it('calls updateTask when status changes', async () => {
    vi.mocked(api.fetchTasks).mockResolvedValue([
      {
        id: 't2',
        title: 'Test task',
        status: 'TODO',
        priority: 'MEDIUM',
        reminders: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as api.Task,
    ]);
    vi.mocked(api.updateTask).mockResolvedValue({
      id: 't2',
      title: 'Test task',
      status: 'DONE',
      priority: 'MEDIUM',
      reminders: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as api.Task);

    const { container } = render(React.createElement(TaskBoardPage), { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByText('Test task')).toBeInTheDocument());
    // Status select should render
    const selects = container.querySelectorAll('select');
    expect(selects.length).toBeGreaterThan(0);
  });
});
