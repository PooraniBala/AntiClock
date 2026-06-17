/**
 * Invoice API client (INV-7)
 */
import apiClient from '../../../lib/apiClient';

// ── Types ─────────────────────────────────────────────────────────────────────

export type InvoiceStatus =
  | 'DRAFT'
  | 'SENT'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'CANCELLED'
  | 'VOID';

export type PaymentMethod = 'BANK_TRANSFER' | 'CHEQUE' | 'ONLINE' | 'UPI' | 'CASH' | 'OTHER';

export interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  gstRate: number;
  totalPrice: number;
  productId?: string | null;
  invoiceId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  reference?: string | null;
  paidAt: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate?: string | null;
  subtotal: number;
  gstAmount: number;
  total: number;
  paidAmount: number;
  currency: string;
  notes?: string | null;
  accountId?: string | null;
  contractId?: string | null;
  dealId?: string | null;
  lineItems: LineItem[];
  payments: Payment[];
  createdAt: string;
  updatedAt: string;
}

export interface LineItemPayload {
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  gstRate: number;
  productId?: string;
}

export interface InvoiceCreatePayload {
  invoiceNumber?: string;
  accountId?: string;
  contractId?: string;
  dealId?: string;
  issueDate?: string;
  dueDate?: string;
  currency?: string;
  taxRate?: number;
  notes?: string;
  lineItems: LineItemPayload[];
}

export interface InvoiceUpdatePayload {
  status?: InvoiceStatus;
  dueDate?: string;
  notes?: string;
  taxRate?: number;
  lineItems?: LineItemPayload[];
}

export interface PaymentCreatePayload {
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  paidAt?: string;
  notes?: string;
}

export interface RevenueGroup {
  period: string;
  revenue: number;
  invoiceCount: number;
}

export interface AgingBucket {
  bucket: string;
  count: number;
  total: number;
}

// ── API functions ─────────────────────────────────────────────────────────────

export async function fetchInvoices(params?: {
  status?: InvoiceStatus;
  account_id?: string;
  skip?: number;
  take?: number;
}): Promise<Invoice[]> {
  const resp = await apiClient.get<Invoice[]>('/v1/invoices', { params });
  return resp.data;
}

export async function fetchInvoice(id: string): Promise<Invoice> {
  const resp = await apiClient.get<Invoice>(`/v1/invoices/${id}`);
  return resp.data;
}

export async function createInvoice(payload: InvoiceCreatePayload): Promise<Invoice> {
  const resp = await apiClient.post<Invoice>('/v1/invoices', payload);
  return resp.data;
}

export async function updateInvoice(id: string, payload: InvoiceUpdatePayload): Promise<Invoice> {
  const resp = await apiClient.patch<Invoice>(`/v1/invoices/${id}`, payload);
  return resp.data;
}

export async function deleteInvoice(id: string): Promise<void> {
  await apiClient.delete(`/v1/invoices/${id}`);
}

export async function sendInvoice(id: string): Promise<Invoice> {
  const resp = await apiClient.post<Invoice>(`/v1/invoices/${id}/send`);
  return resp.data;
}

export async function recordPayment(payload: PaymentCreatePayload): Promise<Payment> {
  const resp = await apiClient.post<Payment>('/v1/invoices/payments', payload);
  return resp.data;
}

export async function fetchRevenueReport(params?: {
  grouping?: 'month' | 'quarter' | 'year';
  currency?: string;
  fx_rate?: number;
}): Promise<RevenueGroup[]> {
  const resp = await apiClient.get<RevenueGroup[]>('/v1/invoices/reports/revenue', { params });
  return resp.data;
}

export async function fetchAgingReport(): Promise<AgingBucket[]> {
  const resp = await apiClient.get<AgingBucket[]>('/v1/invoices/reports/aging');
  return resp.data;
}
