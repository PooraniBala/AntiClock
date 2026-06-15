/**
 * ACTV-10: Calendar View — month/week view of activities + tasks.
 */
import React, { useState } from 'react';
import { useCalendar } from '../hooks/use-calendar';
import type { CalendarEvent } from '../api/activity-api';
import { cn } from '../../../lib/cn';

type ViewMode = 'month' | 'week';

function getMonthDays(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  return cells;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarPage(): React.ReactElement {
  const today = new Date();
  const [view] = useState<ViewMode>('month');
  const [current, setCurrent] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  const year = current.getFullYear();
  const month = current.getMonth();

  // Range for the month
  const startOfRange = new Date(year, month, 1);
  const endOfRange = new Date(year, month + 1, 0, 23, 59, 59);

  const { data: events = [], isLoading } = useCalendar(
    startOfRange.toISOString(),
    endOfRange.toISOString()
  );

  const days = getMonthDays(year, month);

  const eventsForDay = (day: Date): CalendarEvent[] =>
    events.filter((e) => isSameDay(new Date(e.start), day));

  const prev = (): void =>
    setCurrent(new Date(year, month - 1, 1));
  const next = (): void =>
    setCurrent(new Date(year, month + 1, 1));

  return (
    <div className="p-6">
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <button onClick={prev} className="btn btn-sm btn-ghost">‹</button>
          <h1 className="text-lg font-bold text-gray-900 min-w-[160px] text-center">
            {MONTH_NAMES[month]} {year}
          </h1>
          <button onClick={next} className="btn btn-sm btn-ghost">›</button>
        </div>
        <button
          onClick={() => setCurrent(new Date(today.getFullYear(), today.getMonth(), 1))}
          className="btn btn-xs btn-outline border-[#507d2a] text-[#507d2a]"
        >
          Today
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <span className="loading loading-spinner text-[#507d2a]" />
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-200 overflow-hidden bg-white">
          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-gray-100">
            {DAY_NAMES.map((d) => (
              <div key={d} className="text-center text-xs font-bold text-gray-400 py-2">
                {d}
              </div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7">
            {days.map((day, idx) => {
              const dayEvents = day ? eventsForDay(day) : [];
              const isToday = day ? isSameDay(day, today) : false;
              return (
                <div
                  key={idx}
                  className={cn(
                    'min-h-[80px] border-b border-r border-gray-100 p-1.5 relative',
                    !day && 'bg-gray-50',
                    isToday && 'bg-[#f4f9ee]'
                  )}
                >
                  {day && (
                    <>
                      <span className={cn(
                        'text-xs font-bold inline-block w-5 h-5 flex items-center justify-center rounded-full',
                        isToday ? 'bg-[#507d2a] text-white' : 'text-gray-700'
                      )}>
                        {day.getDate()}
                      </span>
                      <div className="mt-1 space-y-0.5">
                        {dayEvents.slice(0, 3).map((e) => (
                          <div
                            key={e.id}
                            className={cn(
                              'text-[9px] font-medium px-1 py-0.5 rounded truncate',
                              e.kind === 'activity' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                            )}
                            title={e.title}
                          >
                            {e.title}
                          </div>
                        ))}
                        {dayEvents.length > 3 && (
                          <p className="text-[9px] text-gray-400">+{dayEvents.length - 3} more</p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex gap-4 mt-4">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-blue-100 border border-blue-200" />
          <span className="text-xs text-gray-500">Activity</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-green-100 border border-green-200" />
          <span className="text-xs text-gray-500">Task</span>
        </div>
      </div>
    </div>
  );
}
