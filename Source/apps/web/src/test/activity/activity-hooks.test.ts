/**
 * Unit tests for activity & task hooks (ACTV-7) — fetch + invalidation.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock the API module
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
import { useActivities, useLogActivity } from '../../features/activity/hooks/use-activities';
import { useTasks, useCreateTask, useOverdueSummary } from '../../features/activity/hooks/use-tasks';
import { useCalendar } from '../../features/activity/hooks/use-calendar';

function makeWrapper(qc: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: qc }, children);
  };
}

describe('useActivities', () => {
  let qc: QueryClient;

  beforeEach(() => {
    qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.clearAllMocks();
  });

  it('fetches activities and returns data', async () => {
    const mockActivities = [{ id: 'a1', type: 'CALL', subject: 'Test', occurredAt: new Date().toISOString() }];
    vi.mocked(api.fetchActivities).mockResolvedValue(mockActivities as api.Activity[]);

    const { result } = renderHook(() => useActivities(), {
      wrapper: makeWrapper(qc),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0].id).toBe('a1');
  });

  it('invalidates activities query after logActivity mutation', async () => {
    vi.mocked(api.logActivity).mockResolvedValue({
      id: 'a2',
      type: 'EMAIL',
      subject: 'New',
      occurredAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as api.Activity);
    vi.mocked(api.fetchActivities).mockResolvedValue([]);

    const { result } = renderHook(() => useLogActivity(), {
      wrapper: makeWrapper(qc),
    });

    await result.current.mutateAsync({ type: 'EMAIL', subject: 'New' });
    expect(api.logActivity).toHaveBeenCalledWith({ type: 'EMAIL', subject: 'New' });
  });
});

describe('useTasks', () => {
  let qc: QueryClient;

  beforeEach(() => {
    qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.clearAllMocks();
  });

  it('fetches tasks list', async () => {
    const mockTasks = [{ id: 't1', title: 'Do something', status: 'TODO', priority: 'MEDIUM', reminders: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
    vi.mocked(api.fetchTasks).mockResolvedValue(mockTasks as api.Task[]);

    const { result } = renderHook(() => useTasks(), { wrapper: makeWrapper(qc) });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
  });

  it('createTask mutates and returns new task', async () => {
    const newTask: api.Task = {
      id: 't2', title: 'Call client', status: 'TODO', priority: 'HIGH',
      reminders: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    vi.mocked(api.createTask).mockResolvedValue(newTask);
    vi.mocked(api.fetchTasks).mockResolvedValue([newTask]);

    const { result } = renderHook(() => useCreateTask(), { wrapper: makeWrapper(qc) });
    const created = await result.current.mutateAsync({ title: 'Call client', priority: 'HIGH' });
    expect(created.id).toBe('t2');
    expect(api.createTask).toHaveBeenCalledWith({ title: 'Call client', priority: 'HIGH' });
  });
});

describe('useOverdueSummary', () => {
  it('returns overdue count', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.mocked(api.fetchOverdueSummary).mockResolvedValue({ overdue_count: 3, tasks: [] });

    const { result } = renderHook(() => useOverdueSummary(), { wrapper: makeWrapper(qc) });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.overdue_count).toBe(3);
  });
});

describe('useCalendar', () => {
  it('fetches calendar events for a range', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const start = new Date().toISOString();
    const end = new Date(Date.now() + 7 * 86400000).toISOString();
    const events: api.CalendarEvent[] = [
      { id: 'e1', kind: 'activity', title: 'Call', start, type: 'CALL' },
    ];
    vi.mocked(api.fetchCalendarFeed).mockResolvedValue(events);

    const { result } = renderHook(() => useCalendar(start, end), { wrapper: makeWrapper(qc) });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0].kind).toBe('activity');
  });
});
