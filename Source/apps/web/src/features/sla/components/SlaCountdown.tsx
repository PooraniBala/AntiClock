/**
 * SLA-9 · UI: SLA countdown component (live timer + breach state)
 */
import React, { useEffect, useState } from 'react';
import { useSlaTracker } from '../hooks/use-sla';
import type { SLATracker } from '../api/sla-api';

interface Props {
  ticketId: string;
  /** compact: show only the icon+time, not the full card */
  compact?: boolean;
}

function formatCountdown(targetIso: string): { label: string; isBreached: boolean; isWarning: boolean } {
  const target = new Date(targetIso).getTime();
  const now = Date.now();
  const diffMs = target - now;

  if (diffMs <= 0) {
    return { label: 'Breached', isBreached: true, isWarning: false };
  }

  const diffMins = Math.floor(diffMs / 60_000);
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;

  const label = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  const isWarning = diffMins <= 60; // warn when ≤ 1 hour
  return { label, isBreached: false, isWarning };
}

export function SlaCountdown({ ticketId, compact = false }: Props): React.ReactElement | null {
  const { data, isLoading } = useSlaTracker(ticketId);
  const tracker = data as SLATracker | null | undefined;

  const [tick, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(interval);
  }, []);

  if (isLoading) return null;
  if (!tracker) return null;

  const status = tracker.status;

  if (status === 'MET') {
    return (
      <span className="badge badge-success badge-sm" data-testid="sla-met">
        SLA Met
      </span>
    );
  }

  if (status === 'BREACHED' || !tracker.resolutionDue) {
    return (
      <span className="badge badge-error badge-sm" data-testid="sla-breached">
        SLA Breached
      </span>
    );
  }

  const { label, isBreached, isWarning } = formatCountdown(tracker.resolutionDue);

  if (compact) {
    return (
      <span
        className={`badge badge-sm ${isBreached ? 'badge-error' : isWarning ? 'badge-warning' : 'badge-info'}`}
        data-testid="sla-countdown"
      >
        {isBreached ? 'Breached' : label}
      </span>
    );
  }

  return (
    <div
      className={`rounded-xl p-3 border ${
        isBreached
          ? 'bg-red-50 border-red-200'
          : isWarning
          ? 'bg-amber-50 border-amber-200'
          : 'bg-blue-50 border-blue-200'
      }`}
      data-testid="sla-countdown-card"
    >
      <div className="flex items-center gap-2 mb-1">
        <div
          className={`w-6 h-6 rounded-md flex items-center justify-center ${
            isBreached ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-blue-500'
          }`}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </div>
        <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">SLA Status</span>
      </div>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-500">Resolution due</p>
          <p className="text-sm text-gray-700">
            {new Date(tracker.resolutionDue).toLocaleString('en-IN', {
              dateStyle: 'short',
              timeStyle: 'short',
            })}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500">Remaining</p>
          <p
            className={`text-lg font-bold ${
              isBreached ? 'text-red-600' : isWarning ? 'text-amber-600' : 'text-blue-600'
            }`}
            data-testid="countdown-label"
          >
            {isBreached ? 'Breached' : label}
          </p>
        </div>
      </div>
      {tracker.firstResponseDue && (
        <div className="mt-2 pt-2 border-t border-current border-opacity-10">
          <p className="text-xs text-gray-500">
            First response:{' '}
            {tracker.firstResponseMet === true ? (
              <span className="text-green-600 font-medium">Met</span>
            ) : tracker.firstResponseMet === false ? (
              <span className="text-red-600 font-medium">Missed</span>
            ) : (
              <span className="text-gray-500">
                due {new Date(tracker.firstResponseDue).toLocaleString('en-IN', { timeStyle: 'short' })}
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
