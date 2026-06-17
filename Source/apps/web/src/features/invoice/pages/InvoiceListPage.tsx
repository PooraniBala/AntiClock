/**
 * INV-8: Invoice list page — mirrors 09-invoicing.html
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInvoices } from '../hooks/use-invoices';
import type { Invoice, InvoiceStatus } from '../api/invoice-api';
import { cn } from '../../../lib/cn';

const STATUS_CONFIG: Record<InvoiceStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'Draft', cls: 'badge-ghost text-gray-600' },
  SENT: { label: 'Sent', cls: 'badge-info text-white' },
  PARTIALLY_PAID: { label: 'Partial', cls: 'badge-warning' },
  PAID: { label: 'Paid', cls: 'badge-success text-white' },
  OVERDUE: { label: 'Overdue', cls: 'badge-error text-white' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-gray-200 text-gray-600' },
  VOID: { label: 'Void', cls: 'bg-gray-100 text-gray-400' },
};

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

function InvoiceRow({ invoice }: { invoice: Invoice }): React.ReactElement {
  const navigate = useNavigate();
  const status = STATUS_CONFIG[invoice.status] ?? { label: invoice.status, cls: 'badge-ghost' };

  return (
    <tr
      className="hover:bg-gray-50 cursor-pointer"
      onClick={() => navigate(`/invoices/${invoice.id}`)}
      data-testid={`invoice-row-${invoice.id}`}
    >
      <td className="py-3 px-4 text-xs font-mono text-gray-500">{invoice.invoiceNumber}</td>
      <td className="py-3 px-4 text-sm text-gray-700">
        {new Date(invoice.issueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
      </td>
      <td className="py-3 px-4 text-sm text-gray-700">
        {invoice.dueDate
          ? new Date(invoice.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
          : '—'}
      </td>
      <td className="py-3 px-4 text-sm font-medium text-gray-900">{formatINR(invoice.total)}</td>
      <td className="py-3 px-4 text-sm text-gray-600">{formatINR(invoice.paidAmount)}</td>
      <td className="py-3 px-4">
        <span className={cn('badge badge-sm', status.cls)}>{status.label}</span>
      </td>
    </tr>
  );
}

export function InvoiceListPage(): React.ReactElement {
  const navigate = useNavigate();
  const [filterStatus, setFilterStatus] = useState<string>('');

  const { data: invoices = [], isLoading } = useInvoices({
    status: (filterStatus as InvoiceStatus) || undefined,
  });

  const totalOutstanding = invoices
    .filter((i) => ['SENT', 'OVERDUE', 'PARTIALLY_PAID'].includes(i.status))
    .reduce((acc, i) => acc + (i.total - i.paidAmount), 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {invoices.length} invoices · Outstanding: {formatINR(totalOutstanding)}
          </p>
        </div>
        <button
          className="btn btn-primary btn-sm gap-2"
          onClick={() => navigate('/invoices/new')}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          New Invoice
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <select
          className="select select-bordered select-sm w-44"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          data-testid="filter-status"
        >
          <option value="">All statuses</option>
          {Object.entries(STATUS_CONFIG).map(([val, cfg]) => (
            <option key={val} value={val}>{cfg.label}</option>
          ))}
        </select>
        {filterStatus && (
          <button className="btn btn-ghost btn-xs" onClick={() => setFilterStatus('')}>
            Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <span className="loading loading-spinner loading-md text-primary" />
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-12 text-center text-gray-400 text-sm">No invoices found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table w-full" data-testid="invoice-table">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-medium text-left">Invoice #</th>
                  <th className="py-3 px-4 font-medium text-left">Issue Date</th>
                  <th className="py-3 px-4 font-medium text-left">Due Date</th>
                  <th className="py-3 px-4 font-medium text-left">Total (₹)</th>
                  <th className="py-3 px-4 font-medium text-left">Paid (₹)</th>
                  <th className="py-3 px-4 font-medium text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invoices.map((inv) => (
                  <InvoiceRow key={inv.id} invoice={inv} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
