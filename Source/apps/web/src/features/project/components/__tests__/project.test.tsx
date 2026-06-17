/**
 * Component tests for Project module (PROJ-11, PROJ-12, PROJ-13).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import React from 'react';

// ── Mock API ──────────────────────────────────────────────────────────────────
vi.mock('../../api/project-api', () => ({
  fetchProjects: vi.fn(),
  fetchProject: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  fetchStatusRollup: vi.fn(),
  fetchStatusReport: vi.fn(),
  fetchMilestones: vi.fn(),
  createMilestone: vi.fn(),
  updateMilestone: vi.fn(),
  deleteMilestone: vi.fn(),
  fetchProjectTasks: vi.fn(),
  createProjectTask: vi.fn(),
  updateProjectTask: vi.fn(),
  deleteProjectTask: vi.fn(),
  pushTaskToJira: vi.fn(),
  fetchDocuments: vi.fn(),
  attachDocument: vi.fn(),
  deleteDocument: vi.fn(),
}));

import * as api from '../../api/project-api';
import { ProjectListPage } from '../../pages/ProjectListPage';
import { ProjectFormPage } from '../../pages/ProjectFormPage';
import { ProjectDetailPage } from '../../pages/ProjectDetailPage';

const mockProject = {
  id: 'proj-1',
  name: 'ERP Modernization',
  description: 'Full ERP modernization',
  status: 'ACTIVE' as const,
  startDate: '2026-01-15T00:00:00Z',
  endDate: '2026-09-30T00:00:00Z',
  budget: '4500000',
  budgetSpent: '1200000',
  healthScore: 80,
  accountId: null,
  dealId: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  phases: [],
  milestones: [],
  tasks: [],
  documents: [],
};

function createWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/projects']}>
        <Routes>
          <Route path="/projects" element={<>{children}</>} />
          <Route path="/projects/new" element={<ProjectFormPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/projects/:id/edit" element={<ProjectFormPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function renderWithRouter(
  ui: React.ReactElement,
  initialEntries = ['/projects'],
) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/projects" element={ui} />
          <Route path="/projects/new" element={<ProjectFormPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/projects/:id/edit" element={<ProjectFormPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// ── ProjectListPage tests ─────────────────────────────────────────────────────

describe('ProjectListPage', () => {
  beforeEach(() => {
    vi.mocked(api.fetchProjects).mockResolvedValue([mockProject]);
    vi.mocked(api.fetchStatusRollup).mockResolvedValue({ total: 5, completed: 3, completionPct: 60 });
  });

  it('renders page title', async () => {
    renderWithRouter(<ProjectListPage />);
    expect(screen.getByText('Projects')).toBeInTheDocument();
  });

  it('renders project cards after load', async () => {
    renderWithRouter(<ProjectListPage />);
    await waitFor(() => {
      expect(screen.getByTestId('project-card-proj-1')).toBeInTheDocument();
    });
    expect(screen.getByText('ERP Modernization')).toBeInTheDocument();
  });

  it('shows empty state when no projects', async () => {
    vi.mocked(api.fetchProjects).mockResolvedValue([]);
    renderWithRouter(<ProjectListPage />);
    await waitFor(() => {
      expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    });
  });

  it('filters by status', async () => {
    renderWithRouter(<ProjectListPage />);
    const filterSelect = screen.getByTestId('filter-status');
    fireEvent.change(filterSelect, { target: { value: 'ACTIVE' } });
    await waitFor(() => {
      expect(api.fetchProjects).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'ACTIVE' }),
      );
    });
  });

  it('has New Project button', () => {
    renderWithRouter(<ProjectListPage />);
    expect(screen.getByTestId('new-project-btn')).toBeInTheDocument();
  });
});

// ── ProjectFormPage tests ─────────────────────────────────────────────────────

describe('ProjectFormPage', () => {
  beforeEach(() => {
    vi.mocked(api.createProject).mockResolvedValue(mockProject);
    vi.mocked(api.fetchProject).mockResolvedValue(mockProject);
    vi.mocked(api.fetchMilestones).mockResolvedValue([]);
    vi.mocked(api.fetchProjectTasks).mockResolvedValue([]);
    vi.mocked(api.fetchDocuments).mockResolvedValue([]);
  });

  it('renders form fields', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/projects/new']}>
          <Routes>
            <Route path="/projects" element={<ProjectListPage />} />
            <Route path="/projects/new" element={<ProjectFormPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByTestId('field-name')).toBeInTheDocument();
    expect(screen.getByTestId('save-btn')).toBeInTheDocument();
  });

  it('adds and removes milestone rows dynamically', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/projects/new']}>
          <Routes>
            <Route path="/projects/new" element={<ProjectFormPage />} />
            <Route path="/projects" element={<ProjectListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const addBtn = screen.getByTestId('add-milestone-btn');
    fireEvent.click(addBtn);
    expect(screen.getByTestId('milestone-row-0')).toBeInTheDocument();
    const removeBtn = screen.getByTestId('remove-milestone-0');
    fireEvent.click(removeBtn);
    expect(screen.queryByTestId('milestone-row-0')).not.toBeInTheDocument();
  });

  it('shows Jira key field when toggle enabled', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/projects/new']}>
          <Routes>
            <Route path="/projects/new" element={<ProjectFormPage />} />
            <Route path="/projects" element={<ProjectListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const toggle = screen.getByTestId('jira-toggle');
    expect(screen.queryByTestId('jira-project-key')).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(screen.getByTestId('jira-project-key')).toBeInTheDocument();
  });

  it('shows validation error for empty name', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/projects/new']}>
          <Routes>
            <Route path="/projects/new" element={<ProjectFormPage />} />
            <Route path="/projects" element={<ProjectListPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByTestId('save-btn'));
    await waitFor(() => {
      expect(screen.getByText('Project name is required')).toBeInTheDocument();
    });
  });
});

// ── ProjectDetailPage tests ───────────────────────────────────────────────────

describe('ProjectDetailPage', () => {
  beforeEach(() => {
    vi.mocked(api.fetchProject).mockResolvedValue(mockProject);
    vi.mocked(api.fetchMilestones).mockResolvedValue([
      {
        id: 'ms-1',
        name: 'MVP Release',
        dueDate: '2026-06-30T00:00:00Z',
        completedAt: null,
        status: 'PENDING' as const,
        order: 0,
        projectId: 'proj-1',
        phaseId: null,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ]);
    vi.mocked(api.fetchProjectTasks).mockResolvedValue([
      {
        id: 'task-1',
        title: 'Implement API',
        description: null,
        status: 'TODO' as const,
        priority: 'MEDIUM' as const,
        effortHours: '8',
        dueDate: null,
        completedAt: null,
        projectId: 'proj-1',
        assigneeId: null,
        jiraIssueKey: 'CRM-42',
        jiraIssueId: null,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ]);
    vi.mocked(api.fetchDocuments).mockResolvedValue([]);
    vi.mocked(api.fetchStatusRollup).mockResolvedValue({ total: 1, completed: 0, completionPct: 0 });
  });

  it('renders project name', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/projects/proj-1']}>
          <Routes>
            <Route path="/projects/:id" element={<ProjectDetailPage />} />
            <Route path="/projects" element={<ProjectListPage />} />
            <Route path="/projects/:id/edit" element={<ProjectFormPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(screen.getByText('ERP Modernization')).toBeInTheDocument();
    });
  });

  it('renders milestones section', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/projects/proj-1']}>
          <Routes>
            <Route path="/projects/:id" element={<ProjectDetailPage />} />
            <Route path="/projects" element={<ProjectListPage />} />
            <Route path="/projects/:id/edit" element={<ProjectFormPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('milestones-section')).toBeInTheDocument();
    });
    expect(screen.getByText('MVP Release')).toBeInTheDocument();
  });

  it('switches to tasks tab', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/projects/proj-1']}>
          <Routes>
            <Route path="/projects/:id" element={<ProjectDetailPage />} />
            <Route path="/projects" element={<ProjectListPage />} />
            <Route path="/projects/:id/edit" element={<ProjectFormPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('tab-tasks')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('tab-tasks'));
    await waitFor(() => {
      expect(screen.getByTestId('tasks-section')).toBeInTheDocument();
    });
    expect(screen.getByText('Implement API')).toBeInTheDocument();
  });

  it('has status report PDF button', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/projects/proj-1']}>
          <Routes>
            <Route path="/projects/:id" element={<ProjectDetailPage />} />
            <Route path="/projects" element={<ProjectListPage />} />
            <Route path="/projects/:id/edit" element={<ProjectFormPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('report-btn')).toBeInTheDocument();
    });
  });
});
