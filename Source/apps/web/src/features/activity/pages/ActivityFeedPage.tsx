/**
 * ACTV-8: Activity Feed page — mirrors 14-activities.html feed.
 */
import React, { useState } from 'react';
import { useActivities } from '../hooks/use-activities';
import { useOverdueSummary } from '../hooks/use-tasks';
import { LogActivityModal } from '../components/LogActivityModal';
import type { Activity, ActivityType } from '../api/activity-api';
import { cn } from '../../../lib/cn';

const TYPE_COLORS: Record<ActivityType, string> = {
  CALL: 'bg-blue-100 text-blue-700',
  EMAIL: 'bg-purple-100 text-purple-700',
  MEETING: 'bg-green-100 text-green-700',
  DEMO: 'bg-amber-100 text-amber-700',
  FOLLOW_UP: 'bg-orange-100 text-orange-700',
  NOTE: 'bg-gray-100 text-gray-700',
  TASK: 'bg-teal-100 text-teal-700',
  OTHER: 'bg-gray-100 text-gray-600',
};

function ActivityItem({ activity }: { activity: Activity }): React.ReactElement {
  const colorClass = TYPE_COLORS[activity.type] ?? 'bg-gray-100 text-gray-600';
  const date = new Date(activity.occurredAt);

  return (
    <div className="flex gap-3 p-4 bg-white rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
      <div className={cn('flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center text-xs font-bold', colorClass)}>
        {activity.type.slice(0, 2)}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate">{activity.subject}</p>
        {activity.body && (
          <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{activity.body}</p>
        )}
        <p className="text-xs text-gray-400 mt-1">
          {date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          {activity.durationMins ? ` · ${activity.durationMins} min` : ''}
        </p>
      </div>
      <span className={cn('self-start text-[10px] font-semibold px-2 py-0.5 rounded-full', colorClass)}>
        {activity.type}
      </span>
    </div>
  );
}

export function ActivityFeedPage(): React.ReactElement {
  const [showLog, setShowLog] = useState(false);
  const { data: activities = [], isLoading } = useActivities();
  const { data: overdue } = useOverdueSummary();

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      {/* Overdue banner */}
      {overdue && overdue.overdue_count > 0 && (
        <div
          role="alert"
          className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3"
        >
          <svg className="w-5 h-5 text-red-500 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <span className="text-sm font-medium text-red-700">
            {overdue.overdue_count} overdue task{overdue.overdue_count !== 1 ? 's' : ''} — check your task board.
          </span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Activity Feed</h1>
          <p className="text-sm text-gray-500 mt-0.5">{activities.length} activities logged</p>
        </div>
        <button
          onClick={() => setShowLog(true)}
          className="btn btn-sm bg-[#507d2a] text-white hover:bg-[#406322] border-none px-4"
        >
          + Log Activity
        </button>
      </div>

      {/* Feed list */}
      {isLoading ? (
        <div className="flex justify-center py-10">
          <span className="loading loading-spinner text-[#507d2a]" />
        </div>
      ) : activities.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-base font-medium">No activities yet</p>
          <p className="text-sm mt-1">Log your first activity to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activities.map((a) => (
            <ActivityItem key={a.id} activity={a} />
          ))}
        </div>
      )}

      {showLog && <LogActivityModal onClose={() => setShowLog(false)} />}
    </div>
  );
}
