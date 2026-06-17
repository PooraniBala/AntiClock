/**
 * INV-9: Invoice form — mirrors form-08-invoice.html
 * Header, line items table (useFieldArray), live GST totals sidebar.
 */
import React, { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCreateInvoice, useInvoice, useUpdateInvoice } from '../hooks/use-invoices';

// ── Zod schema ────────────────────────────────────────────────────────────────

const lineItemSchema = z.object({
  description: z.string().min(1, 'Description required'),
  quantity: z.coerce.number().positive('Must be > 0'),
  unitPrice: z.coerce.number().positive('Must be > 0'),
  discount: z.coerce.number().min(0).max(100).default(0),
  gstRate: z.coerce.number().min(0).default(18),
});

const invoiceFormSchema = z.object({
  accountId: z.string().optional(),
  issueDate: z.string().min(1, 'Issue date required'),
  dueDate: z.string().optional(),
  taxRate: z.coerce.number().min(0).default(18),
  notes: z.string().optional(),
  lineItems: z.array(lineItemSchema).min(1, 'At least one line item required'),
  // UI-only — stripped before POST
  paymentTerms: z.string().optional(),
});

type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtINR(n: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}

const FL = 'flex flex-col gap-1';
const INPUT = 'input input-bordered input-sm w-full';
const CARD = 'bg-white rounded-xl shadow-sm border border-gray-200 p-5';

// ── Component ─────────────────────────────────────────────────────────────────

export function InvoiceFormPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id;

  const { data: existing } = useInvoice(id ?? '');
  const createMutation = useCreateInvoice();
  const updateMutation = useUpdateInvoice();

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: {
      taxRate: 18,
      lineItems: [{ description: '', quantity: 1, unitPrice: 0, discount: 0, gstRate: 18 }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'lineItems' });
  const watchedItems = useWatch({ control, name: 'lineItems' });
  const watchedTaxRate = useWatch({ control, name: 'taxRate' }) ?? 18;

  // Populate form in edit mode
  useEffect(() => {
    if (existing) {
      reset({
        accountId: existing.accountId ?? '',
        issueDate: existing.issueDate?.slice(0, 10) ?? '',
        dueDate: existing.dueDate?.slice(0, 10) ?? '',
        taxRate: 18,
        notes: existing.notes ?? '',
        lineItems: existing.lineItems.length
          ? existing.lineItems.map((li) => ({
              description: li.description,
              quantity: Number(li.quantity),
              unitPrice: Number(li.unitPrice),
              discount: Number(li.discount),
              gstRate: Number(li.gstRate),
            }))
          : [{ description: '', quantity: 1, unitPrice: 0, discount: 0, gstRate: 18 }],
      });
    }
  }, [existing, reset]);

  // Live totals
  const subTotal = (watchedItems ?? []).reduce((acc, li) => {
    const q = Number(li?.quantity) || 0;
    const p = Number(li?.unitPrice) || 0;
    const d = Number(li?.discount) || 0;
    return acc + q * p * (1 - d / 100);
  }, 0);
  const taxAmount = subTotal * (Number(watchedTaxRate) / 100);
  const totalAmount = subTotal + taxAmount;

  const onSubmit = async (values: InvoiceFormValues): Promise<void> => {
    // Strip UI-only fields
    const { paymentTerms: _pt, ...rest } = values;
    const payload = {
      ...rest,
      lineItems: rest.lineItems.map((li) => ({ ...li, productId: undefined })),
    };

    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: { lineItems: payload.lineItems, taxRate: payload.taxRate, notes: payload.notes, dueDate: payload.dueDate } });
    } else {
      await createMutation.mutateAsync(payload);
    }
    navigate('/invoices');
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">{isEdit ? 'Edit Invoice' : 'New Invoice'}</h1>
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/invoices')}>
            Cancel
          </button>
          <button type="submit" form="invoice-form" className="btn btn-primary btn-sm" disabled={isSubmitting}>
            {isSubmitting ? <span className="loading loading-spinner loading-xs" /> : 'Save Invoice'}
          </button>
        </div>
      </div>

      <form id="invoice-form" onSubmit={handleSubmit(onSubmit)} className="flex gap-6 items-start">
        {/* Main */}
        <div className="flex-1 space-y-5">
          {/* Header fields */}
          <div className={CARD}>
            <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <span className="p-1 rounded bg-[#507d2a]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </span>
              Invoice Details
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className={FL}>
                <label className="label-text text-xs font-medium">Account</label>
                <input {...register('accountId')} className={INPUT} placeholder="Account ID" />
              </div>
              <div className={FL}>
                <label className="label-text text-xs font-medium">Issue Date *</label>
                <input type="date" {...register('issueDate')} className={INPUT} />
                {errors.issueDate && <span className="text-error text-xs">{errors.issueDate.message}</span>}
              </div>
              <div className={FL}>
                <label className="label-text text-xs font-medium">Due Date</label>
                <input type="date" {...register('dueDate')} className={INPUT} />
              </div>
              <div className={FL}>
                <label className="label-text text-xs font-medium">GST Rate (%)</label>
                <input type="number" step="0.01" {...register('taxRate')} className={INPUT} />
              </div>
              <div className={FL}>
                <label className="label-text text-xs font-medium">Payment Terms</label>
                <input {...register('paymentTerms')} className={INPUT} placeholder="e.g. Net 30" />
              </div>
            </div>
          </div>

          {/* Line items */}
          <div className={CARD}>
            <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <span className="p-1 rounded bg-[#507d2a]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
              </span>
              Line Items
            </h2>
            <div className="overflow-x-auto">
              <table className="table table-sm w-full">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
                  <tr>
                    <th className="py-2 px-3">Description</th>
                    <th className="py-2 px-3 w-20">Qty</th>
                    <th className="py-2 px-3 w-28">Unit Price (₹)</th>
                    <th className="py-2 px-3 w-20">Disc (%)</th>
                    <th className="py-2 px-3 w-20">GST (%)</th>
                    <th className="py-2 px-3 w-28 text-right">Total (₹)</th>
                    <th className="py-2 px-3 w-10" />
                  </tr>
                </thead>
                <tbody>
                  {fields.map((field, idx) => {
                    const li = watchedItems?.[idx];
                    const lineTotal = (Number(li?.quantity) || 0) * (Number(li?.unitPrice) || 0) * (1 - (Number(li?.discount) || 0) / 100);
                    return (
                      <tr key={field.id}>
                        <td>
                          <input {...register(`lineItems.${idx}.description`)} className="input input-bordered input-xs w-full" placeholder="Description" />
                          {errors.lineItems?.[idx]?.description && (
                            <span className="text-error text-xs">{errors.lineItems[idx]?.description?.message}</span>
                          )}
                        </td>
                        <td>
                          <input type="number" step="0.01" {...register(`lineItems.${idx}.quantity`)} className="input input-bordered input-xs w-full" />
                        </td>
                        <td>
                          <input type="number" step="0.01" {...register(`lineItems.${idx}.unitPrice`)} className="input input-bordered input-xs w-full" />
                        </td>
                        <td>
                          <input type="number" step="0.01" {...register(`lineItems.${idx}.discount`)} className="input input-bordered input-xs w-full" />
                        </td>
                        <td>
                          <input type="number" step="0.01" {...register(`lineItems.${idx}.gstRate`)} className="input input-bordered input-xs w-full" />
                        </td>
                        <td className="text-right text-sm font-medium text-gray-900">
                          {fmtINR(lineTotal)}
                        </td>
                        <td>
                          {fields.length > 1 && (
                            <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => remove(idx)}>
                              ✕
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-xs mt-3"
              onClick={() => append({ description: '', quantity: 1, unitPrice: 0, discount: 0, gstRate: 18 })}
            >
              + Add Line Item
            </button>
          </div>

          {/* Notes */}
          <div className={CARD}>
            <div className={FL}>
              <label className="label-text text-xs font-medium">Notes</label>
              <textarea {...register('notes')} className="textarea textarea-bordered textarea-sm w-full h-20" placeholder="Payment terms, notes..." />
            </div>
          </div>
        </div>

        {/* Totals sidebar */}
        <div className="w-72 space-y-4 sticky top-6">
          <div className={CARD + ' space-y-3'}>
            <h2 className="font-semibold text-gray-700">Summary</h2>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Subtotal</span>
              <span className="font-medium">{fmtINR(subTotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">GST ({watchedTaxRate}%)</span>
              <span className="font-medium">{fmtINR(taxAmount)}</span>
            </div>
            <div className="divider my-1" />
            <div className="flex justify-between text-base font-bold text-[#507d2a]">
              <span>Total</span>
              <span>{fmtINR(totalAmount)}</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
