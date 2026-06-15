/**
 * TanStack Query hooks for tickets (TICK-6).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchTickets,
  fetchTicket,
  createTicket,
  updateTicket,
  deleteTicket,
  fetchTicketNotes,
  addTicketNote,
  type TicketCreatePayload,
  type TicketUpdatePayload,
  type TicketNoteCreatePayload,
} from '../api/ticket-api';

const TICKETS_KEY = ['tickets'] as const;

export function useTickets(params?: Parameters<typeof fetchTickets>[0]) {
  return useQuery({
    queryKey: [...TICKETS_KEY, params],
    queryFn: () => fetchTickets(params),
  });
}

export function useTicket(id: string) {
  return useQuery({
    queryKey: [...TICKETS_KEY, id],
    queryFn: () => fetchTicket(id),
    enabled: !!id,
  });
}

export function useCreateTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: TicketCreatePayload) => createTicket(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: TICKETS_KEY });
    },
  });
}

export function useUpdateTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: TicketUpdatePayload }) =>
      updateTicket(id, payload),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: TICKETS_KEY });
      void qc.invalidateQueries({ queryKey: [...TICKETS_KEY, id] });
    },
  });
}

export function useDeleteTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTicket(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: TICKETS_KEY });
    },
  });
}

export function useTicketNotes(ticketId: string, includeInternal?: boolean) {
  return useQuery({
    queryKey: ['ticket-notes', ticketId, includeInternal],
    queryFn: () => fetchTicketNotes(ticketId, includeInternal),
    enabled: !!ticketId,
  });
}

export function useAddTicketNote(ticketId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: TicketNoteCreatePayload) => addTicketNote(ticketId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ticket-notes', ticketId] });
      void qc.invalidateQueries({ queryKey: [...TICKETS_KEY, ticketId] });
    },
  });
}
