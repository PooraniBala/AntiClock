/**
 * ACTV-9: Task Board — list/board with priority + status.
 */
import React, { useState } from 'react';
import { useTasks, useUpdateTask, useDeleteTask } from '../hooks/use-tasks';
import { NewTaskModal } from '../components/NewTaskModal';
import type { Task, TaskStatus, TaskPriority } from '../api/activity-api';
import { cn } from '../../../lib/cn';

const STATUS_COLS: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'DONE'];
const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  DONE: 'Done',
  CANCELLED: 'Cancelled',
};

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  LOW: 'bg-gray-100 text-gray-500',
  MEDIUM: 'bg-blue-100 text-blue-600',
  HIGH: 'bg-orange-100 text-orange-600',
  URGENT: 'bg-red-100 text-red-600',
};

function TaskCard({ task }: { task: Task }): React.ReactElement {
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const isOverdue =
    task.dueDate && task.status !== 'DONE' && new Date(task.dueDate) < new Date();

  const handleStatusChange = (newStatus: TaskStatus): void => {
    updateTask.mutate({ id: task.id, payload: { status: newStatus } });
  };

  return (
    <div
      className={cn(
        'bg-white rounded-xl border p-3 shadow-sm space-y-2 hover:shadow-md transition-shadow',
        isOverdue ? 'border-red-300' : 'border-gray-100'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-gray-900 flex-1 leading-snug">{task.title}</p>
        <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0', PRIORITY_COLORS[task.priority])}>
          {task.priority}
        </span>
      </div>
      {task.description && (
        <p className="text-xs text-gray-500 line-clamp-2">{task.description}</p>
      )}
      {task.dueDate && (
        <p className={cn('text-xs', isOverdue ? 'text-red-500 font-medium' : 'text-gray-400')}>
          Due: {new Date(task.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
          {isOverdue ? ' — Overdue' : ''}
        </p>
      )}
      <div className="flex items-center gap-2 pt-1">
        <select
          value={task.status}
          onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
          className="select select-xs border-gray-200 text-xs flex-1"
          aria-label="Change task status"
        >
          {STATUS_COLS.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
          <option value="CANCELLED">{STATUS_LABELS.CANCELLED}</option>
        </select>
        <button
          onClick={() => deleteTask.mutate(task.id)}
          className="btn btn-xs btn-ghost text-red-400 hover:text-red-600"
          aria-label="Delete task"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

export function TaskBoardPage(): React.ReactElement {
  const [showNew, setShowNew] = useState(false);
  const { data: tasks = [], isLoading } = useTasks();

  const byStatus = (status: TaskStatus): Task[] =>
    tasks.filter((t) => t.status === status);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Task Board</h1>
          <p className="text-sm text-gray-500 mt-0.5">{tasks.length} tasks total</p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="btn btn-sm bg-[#507d2a] text-white hover:bg-[#406322] border-none px-4"
        >
          + New Task
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <span className="loading loading-spinner text-[#507d2a]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {STATUS_COLS.map((status) => (
            <div key={status} className="bg-gray-50 rounded-2xl p-3 space-y-2">
              <div className="flex items-center gap-2 px-1 pb-1">
                <h2 className="text-sm font-bold text-gray-700 flex-1">{STATUS_LABELS[status]}</h2>
                <span className="badge badge-sm bg-gray-200 text-gray-600 border-none">
                  {byStatus(status).length}
                </span>
              </div>
              {byStatus(status).length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">No tasks</p>
              ) : (
                byStatus(status).map((t) => <TaskCard key={t.id} task={t} />)
              )}
            </div>
          ))}
        </div>
      )}

      {showNew && <NewTaskModal onClose={() => setShowNew(false)} />}
    </div>
  );
}
