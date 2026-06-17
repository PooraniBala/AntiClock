/**
 * PROJ-13: Project detail page — milestones, tasks, documents, status-report button.
 */
import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  useProject,
  useMilestones,
  useProjectTasks,
  useDocuments,
  useDeleteDocument,
} from '../hooks/use-projects';
import type { Milestone, ProjectTask, ProjectDocument, MilestoneStatus, TaskStatus } from '../api/project-api';
import { cn } from '../../../lib/cn';

const MILESTONE_STATUS_CLS: Record<MilestoneStatus, string> = {
  PENDING: 'badge-ghost',
  IN_PROGRESS: 'badge-warning',
  COMPLETED: 'badge-success text-white',
  DELAYED: 'badge-error text-white',
};

const TASK_STATUS_CLS: Record<TaskStatus, string> = {
  TODO: 'badge-ghost',
  IN_PROGRESS: 'badge-warning',
  DONE: 'badge-success text-white',
  CANCELLED: 'bg-gray-200 text-gray-500',
};

function SectionHeader({
  icon,
  title,
  color,
}: {
  icon: React.ReactNode;
  title: string;
  color: string;
}): React.ReactElement {
  return (
    <div className={cn('flex items-center gap-2 text-sm font-semibold text-white px-3 py-2 rounded-lg mb-3', color)}>
      {icon}
      {title}
    </div>
  );
}

export function ProjectDetailPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();

  const { data: project, isLoading } = useProject(id);
  const { data: milestones = [] } = useMilestones(id);
  const { data: tasks = [] } = useProjectTasks(id);
  const { data: documents = [] } = useDocuments(id);
  const deleteDocMut = useDeleteDocument(id);

  const [activeTab, setActiveTab] = useState<'milestones' | 'tasks' | 'docs'>('milestones');

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <span className="loading loading-spinner loading-lg text-[#507d2a]" />
      </div>
    );
  }

  if (!project) {
    return <div className="p-6 text-gray-500">Project not found.</div>;
  }

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <button
            className="text-xs text-gray-400 hover:text-gray-600 mb-1"
            onClick={() => navigate('/projects')}
          >
            ← Projects
          </button>
          <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
          {project.description && (
            <p className="text-sm text-gray-500 mt-1">{project.description}</p>
          )}
        </div>
        <div className="flex gap-2">
          <a
            href={`/api/v1/projects/${id}/report/pdf`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost btn-sm border border-gray-300"
            data-testid="report-btn"
          >
            Status Report PDF
          </a>
          <button
            className="btn btn-sm text-white"
            style={{ backgroundColor: '#507d2a' }}
            onClick={() => navigate(`/projects/${id}/edit`)}
          >
            Edit
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Status" value={project.status.replace('_', ' ')} />
        <StatCard label="Health" value={`${project.healthScore}/100`} />
        <StatCard
          label="Budget"
          value={project.budget ? `₹${Number(project.budget).toLocaleString('en-IN')}` : '—'}
        />
        <StatCard label="Tasks" value={`${tasks.filter((t) => t.status === 'DONE').length}/${tasks.length}`} />
      </div>

      {/* Tabs */}
      <div className="tabs tabs-boxed bg-gray-100 w-fit">
        {(['milestones', 'tasks', 'docs'] as const).map((tab) => (
          <button
            key={tab}
            className={cn('tab capitalize', activeTab === tab && 'tab-active')}
            onClick={() => setActiveTab(tab)}
            data-testid={`tab-${tab}`}
          >
            {tab === 'docs' ? 'Documents' : tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Milestones tab */}
      {activeTab === 'milestones' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm" data-testid="milestones-section">
          <SectionHeader
            color="bg-[#507d2a] rounded-t-xl"
            title="Milestones"
            icon={
              <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
          {milestones.length === 0 ? (
            <div className="px-5 pb-5 text-sm text-gray-400">No milestones yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs text-gray-500 uppercase tracking-wide">
                    <th className="py-2 px-5 text-left">Milestone</th>
                    <th className="py-2 px-5 text-left">Due Date</th>
                    <th className="py-2 px-5 text-left">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {milestones.map((m: Milestone) => (
                    <tr key={m.id} data-testid={`milestone-${m.id}`}>
                      <td className="py-2 px-5 font-medium text-gray-900">{m.name}</td>
                      <td className="py-2 px-5 text-gray-500">
                        {m.dueDate
                          ? new Date(m.dueDate).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td className="py-2 px-5">
                        <span className={cn('badge badge-sm', MILESTONE_STATUS_CLS[m.status])}>
                          {m.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tasks tab */}
      {activeTab === 'tasks' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm" data-testid="tasks-section">
          <SectionHeader
            color="bg-blue-600 rounded-t-xl"
            title="Tasks"
            icon={
              <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2" />
              </svg>
            }
          />
          {tasks.length === 0 ? (
            <div className="px-5 pb-5 text-sm text-gray-400">No tasks yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs text-gray-500 uppercase tracking-wide">
                    <th className="py-2 px-5 text-left">Task</th>
                    <th className="py-2 px-5 text-left">Status</th>
                    <th className="py-2 px-5 text-left">Priority</th>
                    <th className="py-2 px-5 text-left">Effort (hrs)</th>
                    <th className="py-2 px-5 text-left">Jira</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {tasks.map((t: ProjectTask) => (
                    <tr key={t.id} data-testid={`task-${t.id}`}>
                      <td className="py-2 px-5 font-medium text-gray-900">{t.title}</td>
                      <td className="py-2 px-5">
                        <span className={cn('badge badge-sm', TASK_STATUS_CLS[t.status])}>
                          {t.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2 px-5 text-gray-500 capitalize">{t.priority.toLowerCase()}</td>
                      <td className="py-2 px-5 text-gray-500">{t.effortHours ?? '—'}</td>
                      <td className="py-2 px-5">
                        {t.jiraIssueKey ? (
                          <span className="text-xs font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
                            {t.jiraIssueKey}
                          </span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Documents tab */}
      {activeTab === 'docs' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm" data-testid="docs-section">
          <SectionHeader
            color="bg-purple-600 rounded-t-xl"
            title="Documents"
            icon={
              <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            }
          />
          {documents.length === 0 ? (
            <div className="px-5 pb-5 text-sm text-gray-400">No documents attached.</div>
          ) : (
            <ul className="divide-y divide-gray-50 px-5 pb-5">
              {documents.map((d: ProjectDocument) => (
                <li key={d.id} className="flex items-center justify-between py-2" data-testid={`doc-${d.id}`}>
                  <div>
                    <a
                      href={d.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-medium text-[#507d2a] hover:underline"
                    >
                      {d.name}
                    </a>
                    {d.sizeBytes && (
                      <span className="ml-2 text-xs text-gray-400">
                        ({Math.round(d.sizeBytes / 1024)} KB)
                      </span>
                    )}
                  </div>
                  <button
                    className="btn btn-ghost btn-xs text-red-400"
                    onClick={() => deleteDocMut.mutate(d.id)}
                    data-testid={`delete-doc-${d.id}`}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }): React.ReactElement {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-base font-semibold text-gray-900 mt-1">{value}</div>
    </div>
  );
}
