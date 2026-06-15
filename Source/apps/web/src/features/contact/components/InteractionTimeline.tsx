/**
 * CONT-9 · Interaction Timeline component.
 * Renders chronological (most-recent-first) interaction history for a contact.
 */
import React from 'react';
import { cn } from '../../../lib/cn';
import type { Interaction, InteractionType } from '../api/contact-api';

// ── Constants ─────────────────────────────────────────────────────────────────

const TYPE_CONFIG: Record<InteractionType, { label: string; color: string; bg: string; icon: string }> = {
  CALL: { label: 'Call', color: '#2563eb', bg: '#dbeafe', icon: '📞' },
  EMAIL: { label: 'Email', color: '#7c3aed', bg: '#ede9fe', icon: '✉️' },
  MEETING: { label: 'Meeting', color: '#059669', bg: '#d1fae5', icon: '🤝' },
  NOTE: { label: 'Note', color: '#d97706', bg: '#fef3c7', icon: '📝' },
  DEMO: { label: 'Demo', color: '#db2777', bg: '#fce7f3', icon: '🖥️' },
  VISIT: { label: 'Visit', color: '#0891b2', bg: '#cffafe', icon: '🏢' },
  LINKEDIN: { label: 'LinkedIn', color: '#0a66c2', bg: '#dbeafe', icon: '💼' },
  OTHER: { label: 'Other', color: '#6b7280', bg: '#f3f4f6', icon: '💬' },
};

// ── Props ─────────────────────────────────────────────────────────────────────

interface InteractionTimelineProps {
  interactions: Interaction[];
  isLoading?: boolean;
  onLogInteraction?: () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function InteractionTimeline({
  interactions,
  isLoading = false,
  onLogInteraction,
}: InteractionTimelineProps): React.ReactElement {
  if (isLoading) {
    return (
      <div className="p-6 text-center text-gray-400 text-sm">Loading interactions…</div>
    );
  }

  if (interactions.length === 0) {
    return (
      <div className="p-6 text-center">
        <p className="text-gray-400 text-sm mb-3">No interactions logged yet.</p>
        {onLogInteraction && (
          <button
            className="btn btn-sm text-white"
            style={{ background: '#507d2a' }}
            onClick={onLogInteraction}
          >
            Log first interaction
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Timeline vertical line */}
      <div className="absolute left-6 top-0 bottom-0 w-px bg-gray-200" />

      <div className="space-y-0">
        {interactions.map((item, idx) => {
          const cfg = TYPE_CONFIG[item.type as InteractionType] ?? TYPE_CONFIG.OTHER;
          const date = new Date(item.occurred_at);
          const isLast = idx === interactions.length - 1;

          return (
            <div
              key={item.id}
              className={cn('relative flex gap-4 pl-4', !isLast && 'pb-4')}
              data-testid="interaction-item"
            >
              {/* Dot */}
              <div
                className="relative z-10 flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] mt-0.5"
                style={{ background: cfg.bg, border: `2px solid ${cfg.color}` }}
                title={cfg.label}
              >
                <span>{cfg.icon}</span>
              </div>

              {/* Content */}
              <div className="flex-1 bg-white rounded-lg border border-gray-100 shadow-sm p-3 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div>
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold mr-2"
                      style={{ background: cfg.bg, color: cfg.color }}
                    >
                      {cfg.label}
                    </span>
                    <span className="text-[13px] font-semibold text-gray-900">{item.subject}</span>
                  </div>
                  <span className="text-[11px] text-gray-400 flex-shrink-0">
                    {date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                {item.body && (
                  <p className="text-[12px] text-gray-600 mt-1 leading-relaxed">{item.body}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
