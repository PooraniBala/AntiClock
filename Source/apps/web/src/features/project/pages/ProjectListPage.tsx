/**
 * PROJ-11: Project list page — mirrors 07-projects.html
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjects } from '../hooks/use-projects';
import type { Project, ProjectStatus } from '../api/project-api';
import { cn } from '../../../lib/cn';

const STATUS_CONFIG: Record<ProjectStatus, { label: string; cls: string }> = {
  PLANNING: { label: 'Planning', cls: 'badge-info text-white' },
  ACTIVE: { label: 'Active', cls: 'badge-success text-white' },
  ON_HOLD: { label: 'On Hold', cls: 'badge-warning' },
  COMPLETED: { label: 'Completed', cls: 'bg-gray-200 text-gray-700' },
  CANCELLED: { label: 'Cancelled', cls: 'badge-error text-white' },
  DELAYED: { label: 'Delayed', cls: 'bg-orange-100 text-orange-700' },
};

const HEALTH_COLOR = (score: number): string => {
  if (score >= 75) return 'text-green-600';
  if (score >= 50) return 'text-yellow-600';
  return 'text-red-500';
};

function ProjectCard({ project }: { project: Project }): React.ReactElement {
  const navigate = useNavigate();
  const statusCfg = STATUS_CONFIG[project.status] ?? { label: project.status, cls: 'badge-ghost' };

  const budgetFormatted = project.budget
    ? `₹${Number(project.budget).toLocaleString('en-IN')}`
    : '—';

  const dateLabel = (() => {
    if (project.startDate && project.endDate) {
      const s = new Date(project.startDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
      const e = new Date(project.endDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
      return `${s} – ${e}`;
    }
    return '—';
  })();

  return (
    <div
      className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 cursor-pointer hover:shadow-md transition-shadow"
      onClick={() => navigate(`/projects/${project.id}`)}
      data-testid={`project-card-${project.id}`}
    >
      <div className="flex items-start justify-between mb-3">
        <h3 className="text-base font-semibold text-gray-900 line-clamp-2">{project.name}</h3>
        <span className={cn('badge badge-sm ml-2 shrink-0', statusCfg.cls)}>{statusCfg.label}</span>
      </div>

      {project.description && (
        <p className="text-sm text-gray-500 line-clamp-2 mb-3">{project.description}</p>
      )}

      <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 mt-auto">
        <div>
          <span className="font-medium text-gray-700">Budget</span>
          <div>{budgetFormatted}</div>
        </div>
        <div>
          <span className="font-medium text-gray-700">Timeline</span>
          <div>{dateLabel}</div>
        </div>
        <div className="col-span-2 flex items-center gap-1 mt-1">
          <span className="font-medium text-gray-700">Health:</span>
          <span className={cn('font-semibold', HEALTH_COLOR(project.healthScore))}>
            {project.healthScore}/100
          </span>
        </div>
      </div>
    </div>
  );
}

export function ProjectListPage(): React.ReactElement {
  const navigate = useNavigate();
  const [filterStatus, setFilterStatus] = useState<string>('');

  const { data: projects = [], isLoading } = useProjects({
    status: (filterStatus as ProjectStatus) || undefined,
  });

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Projects</h1>
          <p className="text-sm text-gray-500 mt-0.5">{projects.length} project(s)</p>
        </div>
        <button
          className="btn btn-sm text-white"
          style={{ backgroundColor: '#507d2a' }}
          onClick={() => navigate('/projects/new')}
          data-testid="new-project-btn"
        >
          + New Project
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap" data-testid="project-filters">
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

        {filterStatus && (
          <button
            className="btn btn-ghost btn-sm text-gray-500"
            onClick={() => setFilterStatus('')}
          >
            Clear filter
          </button>
        )}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-md text-[#507d2a]" />
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center py-12 text-gray-400" data-testid="empty-state">
          No projects found.
        </div>
      ) : (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          data-testid="project-grid"
        >
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      )}
    </div>
  );
}
