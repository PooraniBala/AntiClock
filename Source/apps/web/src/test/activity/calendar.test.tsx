/**
 * Component tests for CalendarPage (ACTV-10).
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
import { CalendarPage } from '../../features/activity/pages/CalendarPage';

function Wrapper({ children }: { children: React.ReactNode }): React.ReactElement {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(
    QueryClientProvider,
    { client: qc },
    React.createElement(MemoryRouter, null, children)
  );
}

describe('CalendarPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders month/year header', async () => {
    vi.mocked(api.fetchCalendarFeed).mockResolvedValue([]);
    render(React.createElement(CalendarPage), { wrapper: Wrapper });
    // Should show current month name
    const now = new Date();
    const MONTH_NAMES = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    expect(screen.getByText(new RegExp(MONTH_NAMES[now.getMonth()]))).toBeInTheDocument();
  });

  it('renders day column headers', () => {
    vi.mocked(api.fetchCalendarFeed).mockResolvedValue([]);
    render(React.createElement(CalendarPage), { wrapper: Wrapper });
    expect(screen.getByText('Sun')).toBeInTheDocument();
    expect(screen.getByText('Mon')).toBeInTheDocument();
    expect(screen.getByText('Sat')).toBeInTheDocument();
  });

  it('renders events in correct day cells', async () => {
    const now = new Date();
    // Place an event today
    const todayIso = now.toISOString();
    vi.mocked(api.fetchCalendarFeed).mockResolvedValue([
      { id: 'e1', kind: 'activity', title: 'Board meeting', start: todayIso, type: 'MEETING' },
    ]);

    render(React.createElement(CalendarPage), { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByText('Board meeting')).toBeInTheDocument());
  });

  it('shows legend with Activity and Task labels', () => {
    vi.mocked(api.fetchCalendarFeed).mockResolvedValue([]);
    render(React.createElement(CalendarPage), { wrapper: Wrapper });
    expect(screen.getByText('Activity')).toBeInTheDocument();
    expect(screen.getByText('Task')).toBeInTheDocument();
  });
});
