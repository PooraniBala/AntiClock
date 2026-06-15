/**
 * TanStack Query hook for calendar feed (ACTV-7).
 */
import { useQuery } from '@tanstack/react-query';
import { fetchCalendarFeed } from '../api/activity-api';

export function useCalendar(start: string, end: string) {
  return useQuery({
    queryKey: ['calendar', start, end],
    queryFn: () => fetchCalendarFeed(start, end),
    enabled: Boolean(start && end),
  });
}
