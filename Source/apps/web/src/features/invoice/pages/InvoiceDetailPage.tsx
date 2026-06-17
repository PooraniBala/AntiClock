/**
 * INV-10: Invoice detail page — view, export PDF, record payment.
 */
import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useInvoice, useRecordPayment, useSendInvoice } from '../hooks/use-invoices';
import type { PaymentMethod } from '../api/invoice-api';
import { cn } from '../../../lib/cn';

function fmtINR(n: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}

function fmtDate(d: string | null | undefined): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const STATUS_CLS: Record<string, string> = {
  DRAFT: 'badge-ghost',
  SENT: 'badge-info text-white',
  PARTIALLY_PAID: 'badge-warning',
  PAID: 'badge-success text-white',
  OVERDUE: 'badge-error text-white',
  CANCELLED: 'bg-gray-200 text-gray-600',
  VOID: 'bg-gray-100 text-gray-400',
};

const CARD = 'bg-white rounded-xl shadow-sm border border-gray-200 p-5';

export function InvoiceDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: invoice, isLoading } = useInvoice(id ?? '');
  const recordPaymentMutation = useRecordPayment();
  const sendInvoiceMutation = useSendInvoice();

  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [payRef, setPayRef] = useState('');

  if (isLoading) {
    return (
      <div className="p-12 flex justify-center">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="p-6">
        <p className="text-gray-500">Invoice not found.</p>
        <button className="btn btn-ghost btn-sm mt-3" onClick={() => navigate('/invoices')}>Back</button>
      </div>
    );
  }

  const balance = invoice.total - invoice.paidAmount;

  const handlePrint = (): void => {
    window.print();
  };

  const handleSend = async (): Promise<void> => {
    await sendInvoiceMutation.mutateAsync(invoice.id);
  };

  const handleRecordPayment = async (): Promise<void> => {
    if (!payAmount) return;
    await recordPaymentMutation.mutateAsync({
      invoiceId: invoice.id,
      amount: parseFloat(payAmount),
      method: payMethod,
      reference: payRef || undefined,
    });
    setShowPayModal(false);
    setPayAmount('');
    setPayRef('');
  };

  return (
    <div className="p-6 space-y-6 print:p-0" id="invoice-print">
      {/* Action bar (hidden on print) */}
      <div className="flex items-center justify-between print:hidden">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/invoices')}>
          ← Back
        </button>
        <div className="flex gap-2">
          {invoice.status === 'DRAFT' && (
            <button
              className="btn btn-outline btn-sm"
              onClick={handleSend}
              disabled={sendInvoiceMutation.isPending}
            >
              Send Invoice
            </button>
          )}
          {['SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(invoice.status) && (
            <button
              className="btn btn-success btn-sm text-white"
              onClick={() => setShowPayModal(true)}
              data-testid="record-payment-btn"
            >
              Record Payment
            </button>
          )}
          <button className="btn btn-outline btn-sm" onClick={handlePrint}>
            Print / PDF
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => navigate(`/invoices/${invoice.id}/edit`)}>
            Edit
          </button>
        </div>
      </div>

      {/* Invoice card */}
      <div className={CARD + ' space-y-6'}>
        {/* Invoice header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{invoice.invoiceNumber}</h1>
            <p className="text-sm text-gray-500 mt-1">Issue date: {fmtDate(invoice.issueDate)}</p>
            {invoice.dueDate && (
              <p className="text-sm text-gray-500">Due date: {fmtDate(invoice.dueDate)}</p>
            )}
          </div>
          <span className={cn('badge badge-lg', STATUS_CLS[invoice.status] ?? 'badge-ghost')}>
            {invoice.status}
          </span>
        </div>

        {/* Line items */}
        <div>
          <h2 className="text-sm font-semibold text-gray-600 mb-3">Line Items</h2>
          <div className="overflow-x-auto">
            <table className="table table-sm w-full">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
                <tr>
                  <th className="py-2 px-3">Description</th>
                  <th className="py-2 px-3">Qty</th>
                  <th className="py-2 px-3">Unit Price</th>
                  <th className="py-2 px-3">Disc (%)</th>
                  <th className="py-2 px-3">GST (%)</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lineItems.map((li) => (
                  <tr key={li.id}>
                    <td>{li.description}</td>
                    <td>{li.quantity}</td>
                    <td>{fmtINR(Number(li.unitPrice))}</td>
                    <td>{li.discount}%</td>
                    <td>{li.gstRate}%</td>
                    <td className="text-right font-medium">{fmtINR(Number(li.totalPrice))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-64 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Subtotal</span>
              <span>{fmtINR(Number(invoice.subtotal))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">GST</span>
              <span>{fmtINR(Number(invoice.gstAmount))}</span>
            </div>
            <div className="flex justify-between font-bold text-base border-t pt-2">
              <span>Total</span>
              <span>{fmtINR(Number(invoice.total))}</span>
            </div>
            <div className="flex justify-between text-green-600">
              <span>Paid</span>
              <span>{fmtINR(Number(invoice.paidAmount))}</span>
            </div>
            {balance > 0 && (
              <div className="flex justify-between text-red-600 font-semibold">
                <span>Balance</span>
                <span>{fmtINR(balance)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Payments history */}
        {invoice.payments.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-gray-600 mb-3">Payment History</h2>
            <div className="space-y-2">
              {invoice.payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between bg-gray-50 rounded p-3 text-sm">
                  <div>
                    <span className="font-medium">{fmtINR(Number(p.amount))}</span>
                    <span className="ml-2 text-gray-500">{p.method}</span>
                    {p.reference && <span className="ml-2 text-gray-400">Ref: {p.reference}</span>}
                  </div>
                  <span className="text-gray-400">{fmtDate(p.paidAt)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {invoice.notes && (
          <div className="bg-gray-50 rounded p-3 text-sm text-gray-600">
            <span className="font-medium">Notes: </span>{invoice.notes}
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      {showPayModal && (
        <div className="modal modal-open">
          <div className="modal-box max-w-sm">
            <h3 className="font-bold text-lg mb-4">Record Payment</h3>
            <div className="space-y-3">
              <div className="flex flex-col gap-1">
                <label className="label-text text-xs font-medium">Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  className="input input-bordered input-sm w-full"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder={`Balance: ${fmtINR(balance)}`}
                  data-testid="pay-amount-input"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="label-text text-xs font-medium">Method</label>
                <select
                  className="select select-bordered select-sm w-full"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="ONLINE">Online</option>
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="label-text text-xs font-medium">Reference</label>
                <input
                  className="input input-bordered input-sm w-full"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="UTR / cheque number"
                />
              </div>
            </div>
            <div className="modal-action">
              <button className="btn btn-ghost btn-sm" onClick={() => setShowPayModal(false)}>Cancel</button>
              <button
                className="btn btn-success btn-sm text-white"
                onClick={handleRecordPayment}
                disabled={recordPaymentMutation.isPending || !payAmount}
                data-testid="confirm-payment-btn"
              >
                {recordPaymentMutation.isPending ? <span className="loading loading-spinner loading-xs" /> : 'Record'}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setShowPayModal(false)} />
        </div>
      )}
    </div>
  );
}
