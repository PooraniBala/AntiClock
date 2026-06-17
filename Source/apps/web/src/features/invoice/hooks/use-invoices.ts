/**
 * TanStack Query hooks for invoices (INV-7).
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchInvoices,
  fetchInvoice,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  sendInvoice,
  recordPayment,
  fetchRevenueReport,
  fetchAgingReport,
  type InvoiceCreatePayload,
  type InvoiceUpdatePayload,
  type PaymentCreatePayload,
} from '../api/invoice-api';

const INVOICES_KEY = ['invoices'] as const;
const REVENUE_KEY = ['invoices', 'revenue'] as const;
const AGING_KEY = ['invoices', 'aging'] as const;

export function useInvoices(params?: Parameters<typeof fetchInvoices>[0]) {
  return useQuery({
    queryKey: [...INVOICES_KEY, params],
    queryFn: () => fetchInvoices(params),
  });
}

export function useInvoice(id: string) {
  return useQuery({
    queryKey: [...INVOICES_KEY, id],
    queryFn: () => fetchInvoice(id),
    enabled: !!id,
  });
}

export function useCreateInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: InvoiceCreatePayload) => createInvoice(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: INVOICES_KEY });
    },
  });
}

export function useUpdateInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: InvoiceUpdatePayload }) =>
      updateInvoice(id, payload),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: INVOICES_KEY });
      void qc.invalidateQueries({ queryKey: [...INVOICES_KEY, id] });
    },
  });
}

export function useDeleteInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteInvoice(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: INVOICES_KEY });
    },
  });
}

export function useSendInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => sendInvoice(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: INVOICES_KEY });
    },
  });
}

export function useRecordPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: PaymentCreatePayload) => recordPayment(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: INVOICES_KEY });
    },
  });
}

export function useRevenueReport(params?: Parameters<typeof fetchRevenueReport>[0]) {
  return useQuery({
    queryKey: [...REVENUE_KEY, params],
    queryFn: () => fetchRevenueReport(params),
  });
}

export function useAgingReport() {
  return useQuery({
    queryKey: AGING_KEY,
    queryFn: fetchAgingReport,
  });
}
