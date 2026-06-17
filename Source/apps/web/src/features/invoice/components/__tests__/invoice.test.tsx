/**
 * Frontend unit tests for INV-7 through INV-11.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

// Mock react-router-dom
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ id: 'inv-1' }),
  BrowserRouter: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', null, children),
}));

// Mock hooks
const mockUseInvoices = vi.fn();
const mockUseInvoice = vi.fn();
const mockUseCreateInvoice = vi.fn();
const mockUseUpdateInvoice = vi.fn();
const mockUseRecordPayment = vi.fn();
const mockUseSendInvoice = vi.fn();
const mockUseAgingReport = vi.fn();
const mockUseRevenueReport = vi.fn();

vi.mock('../../hooks/use-invoices', () => ({
  useInvoices: (...args: unknown[]) => mockUseInvoices(...args),
  useInvoice: (...args: unknown[]) => mockUseInvoice(...args),
  useCreateInvoice: (...args: unknown[]) => mockUseCreateInvoice(...args),
  useUpdateInvoice: (...args: unknown[]) => mockUseUpdateInvoice(...args),
  useRecordPayment: (...args: unknown[]) => mockUseRecordPayment(...args),
  useSendInvoice: (...args: unknown[]) => mockUseSendInvoice(...args),
  useAgingReport: (...args: unknown[]) => mockUseAgingReport(...args),
  useRevenueReport: (...args: unknown[]) => mockUseRevenueReport(...args),
}));

import { InvoiceListPage } from '../../pages/InvoiceListPage';
import { InvoiceDetailPage } from '../../pages/InvoiceDetailPage';
import { InvoiceAgingPage } from '../../pages/InvoiceAgingPage';

const sampleInvoice = {
  id: 'inv-1',
  invoiceNumber: 'INV-00001',
  status: 'DRAFT' as const,
  issueDate: new Date().toISOString(),
  dueDate: null,
  subtotal: 10000,
  gstAmount: 1800,
  total: 11800,
  paidAmount: 0,
  currency: 'INR',
  notes: null,
  accountId: 'acct-1',
  contractId: null,
  dealId: null,
  lineItems: [
    {
      id: 'li-1',
      description: 'Consulting',
      quantity: 2,
      unitPrice: 5000,
      discount: 0,
      gstRate: 18,
      totalPrice: 10000,
      productId: null,
      invoiceId: 'inv-1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  payments: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

// ── INV-8: Invoice list ───────────────────────────────────────────────────────

describe('InvoiceListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state', () => {
    mockUseInvoices.mockReturnValue({ data: [], isLoading: true });
    render(React.createElement(InvoiceListPage));
    expect(document.querySelector('.loading')).toBeTruthy();
  });

  it('renders invoice rows', () => {
    mockUseInvoices.mockReturnValue({ data: [sampleInvoice], isLoading: false });
    render(React.createElement(InvoiceListPage));
    expect(screen.getByTestId('invoice-table')).toBeTruthy();
    expect(screen.getByTestId(`invoice-row-${sampleInvoice.id}`)).toBeTruthy();
  });

  it('renders empty state', () => {
    mockUseInvoices.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(InvoiceListPage));
    expect(screen.getByText('No invoices found.')).toBeTruthy();
  });

  it('shows invoice number in table', () => {
    mockUseInvoices.mockReturnValue({ data: [sampleInvoice], isLoading: false });
    render(React.createElement(InvoiceListPage));
    expect(screen.getByText('INV-00001')).toBeTruthy();
  });

  it('renders DRAFT status badge', () => {
    mockUseInvoices.mockReturnValue({ data: [sampleInvoice], isLoading: false });
    render(React.createElement(InvoiceListPage));
    expect(screen.getByText('Draft')).toBeTruthy();
  });

  it('filters by status', () => {
    mockUseInvoices.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(InvoiceListPage));
    const select = screen.getByTestId('filter-status');
    fireEvent.change(select, { target: { value: 'SENT' } });
    expect((select as HTMLSelectElement).value).toBe('SENT');
  });
});

// ── INV-10: Invoice detail ────────────────────────────────────────────────────

describe('InvoiceDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseRecordPayment.mockReturnValue({ mutateAsync: vi.fn(), isPending: false });
    mockUseSendInvoice.mockReturnValue({ mutateAsync: vi.fn(), isPending: false });
  });

  it('renders loading state', () => {
    mockUseInvoice.mockReturnValue({ data: undefined, isLoading: true });
    render(React.createElement(InvoiceDetailPage));
    expect(document.querySelector('.loading')).toBeTruthy();
  });

  it('renders invoice number', () => {
    mockUseInvoice.mockReturnValue({ data: sampleInvoice, isLoading: false });
    render(React.createElement(InvoiceDetailPage));
    expect(screen.getByText('INV-00001')).toBeTruthy();
  });

  it('renders line items', () => {
    mockUseInvoice.mockReturnValue({ data: sampleInvoice, isLoading: false });
    render(React.createElement(InvoiceDetailPage));
    expect(screen.getByText('Consulting')).toBeTruthy();
  });

  it('shows Send button for DRAFT invoice', () => {
    mockUseInvoice.mockReturnValue({ data: sampleInvoice, isLoading: false });
    render(React.createElement(InvoiceDetailPage));
    expect(screen.getByText('Send Invoice')).toBeTruthy();
  });

  it('shows Record Payment button for SENT invoice', () => {
    const sentInvoice = { ...sampleInvoice, status: 'SENT' as const };
    mockUseInvoice.mockReturnValue({ data: sentInvoice, isLoading: false });
    render(React.createElement(InvoiceDetailPage));
    expect(screen.getByTestId('record-payment-btn')).toBeTruthy();
  });

  it('opens payment modal on Record Payment click', async () => {
    const sentInvoice = { ...sampleInvoice, status: 'SENT' as const };
    mockUseInvoice.mockReturnValue({ data: sentInvoice, isLoading: false });
    render(React.createElement(InvoiceDetailPage));
    fireEvent.click(screen.getByTestId('record-payment-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('pay-amount-input')).toBeTruthy();
    });
  });

  it('confirm payment button disabled when amount empty', async () => {
    const sentInvoice = { ...sampleInvoice, status: 'SENT' as const };
    mockUseInvoice.mockReturnValue({ data: sentInvoice, isLoading: false });
    render(React.createElement(InvoiceDetailPage));
    fireEvent.click(screen.getByTestId('record-payment-btn'));
    await waitFor(() => {
      const btn = screen.getByTestId('confirm-payment-btn') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });
  });
});

// ── INV-11: Aging report ──────────────────────────────────────────────────────

describe('InvoiceAgingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders aging grid', () => {
    mockUseAgingReport.mockReturnValue({
      data: [
        { bucket: '0-30', count: 3, total: 150000 },
        { bucket: '31-60', count: 1, total: 50000 },
        { bucket: '61-90', count: 0, total: 0 },
        { bucket: '91+', count: 2, total: 200000 },
      ],
      isLoading: false,
    });
    mockUseRevenueReport.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(InvoiceAgingPage));
    expect(screen.getByTestId('aging-grid')).toBeTruthy();
    expect(screen.getByTestId('bucket-0-30')).toBeTruthy();
    expect(screen.getByTestId('bucket-91+')).toBeTruthy();
  });

  it('shows loading spinner when loading', () => {
    mockUseAgingReport.mockReturnValue({ data: [], isLoading: true });
    mockUseRevenueReport.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(InvoiceAgingPage));
    expect(document.querySelector('.loading')).toBeTruthy();
  });

  it('shows bucket count', () => {
    mockUseAgingReport.mockReturnValue({
      data: [{ bucket: '0-30', count: 5, total: 100000 }],
      isLoading: false,
    });
    mockUseRevenueReport.mockReturnValue({ data: [], isLoading: false });
    render(React.createElement(InvoiceAgingPage));
    // count = 5
    expect(screen.getByText('5')).toBeTruthy();
  });

  it('renders revenue table', () => {
    mockUseAgingReport.mockReturnValue({ data: [], isLoading: false });
    mockUseRevenueReport.mockReturnValue({
      data: [{ period: '2026-01', revenue: 500000, invoiceCount: 3 }],
      isLoading: false,
    });
    render(React.createElement(InvoiceAgingPage));
    expect(screen.getByText('2026-01')).toBeTruthy();
  });
});
