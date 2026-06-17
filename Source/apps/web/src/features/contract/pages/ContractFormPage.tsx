/**
 * CONTR-9: Contract Form page — mirrors form-07-contract.html
 * Create/edit contract with terms, dates, services checklist, signatories.
 */
import React, { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useContract, useCreateContract, useUpdateContract } from '../hooks/use-contracts';
import { cn } from '../../../lib/cn';

// ── Layout constants ─────────────────────────────────────────────────────────
const FL = 'flex flex-col gap-1';
const INPUT = 'input input-bordered input-sm w-full';
const CARD = 'bg-white rounded-xl border border-gray-100 shadow-sm p-5';
const SEC = 'text-xs font-semibold text-white uppercase tracking-wide px-2 py-1 rounded flex items-center gap-2';

const contractSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  status: z.enum(['DRAFT', 'ACTIVE', 'EXPIRED', 'TERMINATED', 'PENDING_RENEWAL', 'RENEWED']).default('DRAFT'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  value: z.string().optional(),
  currency: z.string().default('INR'),
  terms: z.string().optional(),
  autoRenew: z.boolean().default(false),
  renewalNoticeDays: z.coerce.number().min(1).default(30),
  accountId: z.string().optional(),
  dealId: z.string().optional(),
});

type ContractFormValues = z.infer<typeof contractSchema>;

const SERVICES = [
  'Software Development',
  'IT Support & Maintenance',
  'Cloud Infrastructure',
  'Security Services',
  'Data Analytics',
  'Project Management',
  'Consulting',
  'Training',
];

export function ContractFormPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id;

  const { data: existing } = useContract(id ?? '');
  const createMut = useCreateContract();
  const updateMut = useUpdateContract();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ContractFormValues>({
    resolver: zodResolver(contractSchema),
    defaultValues: {
      status: 'DRAFT',
      currency: 'INR',
      autoRenew: false,
      renewalNoticeDays: 30,
    },
  });

  useEffect(() => {
    if (existing) {
      reset({
        title: existing.title,
        status: existing.status as ContractFormValues['status'],
        startDate: existing.startDate?.slice(0, 10) ?? '',
        endDate: existing.endDate?.slice(0, 10) ?? '',
        value: existing.value ?? '',
        currency: existing.currency,
        terms: existing.terms ?? '',
        autoRenew: existing.autoRenew,
        renewalNoticeDays: existing.renewalNoticeDays,
        accountId: existing.accountId ?? '',
        dealId: existing.dealId ?? '',
      });
    }
  }, [existing, reset]);

  const autoRenew = watch('autoRenew');
  const endDate = watch('endDate');
  const noticeDays = watch('renewalNoticeDays');

  // Compute renewal reminder date preview
  const renewalAlertDate = React.useMemo(() => {
    if (!endDate || !noticeDays) return null;
    const end = new Date(endDate);
    end.setDate(end.getDate() - noticeDays);
    return end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }, [endDate, noticeDays]);

  async function onSubmit(values: ContractFormValues): Promise<void> {
    const payload = {
      ...values,
      value: values.value ? parseFloat(values.value) : undefined,
    };
    if (isEdit && id) {
      await updateMut.mutateAsync({ id, payload });
      navigate(`/contracts/${id}`);
    } else {
      const c = await createMut.mutateAsync(payload);
      navigate(`/contracts/${c.id}`);
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {isEdit ? 'Edit Contract' : 'New Contract'}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {isEdit ? `Editing ${existing?.contractNumber}` : 'Create a new contract'}
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-sm btn-ghost" onClick={() => navigate('/contracts')}>
            Cancel
          </button>
          <button
            type="submit"
            form="contract-form"
            className="btn btn-sm text-white"
            style={{ backgroundColor: '#507d2a' }}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Saving...' : isEdit ? 'Update Contract' : 'Save Contract'}
          </button>
        </div>
      </div>

      <form id="contract-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="flex gap-6">
          {/* Main column */}
          <div className="flex-1 flex flex-col gap-4">
            {/* Basic info */}
            <div className={CARD}>
              <div className={cn(SEC, 'mb-4')} style={{ backgroundColor: '#507d2a' }}>
                <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Contract Details
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className={cn(FL, 'col-span-2')}>
                  <label className="text-xs font-medium text-gray-600">Contract Title *</label>
                  <input {...register('title')} className={INPUT} placeholder="e.g. Annual Support Agreement" />
                  {errors.title && <span className="text-xs text-red-500">{errors.title.message}</span>}
                </div>
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Status</label>
                  <select {...register('status')} className="select select-bordered select-sm w-full">
                    <option value="DRAFT">Draft</option>
                    <option value="ACTIVE">Active</option>
                    <option value="PENDING_RENEWAL">Pending Renewal</option>
                    <option value="EXPIRED">Expired</option>
                    <option value="TERMINATED">Terminated</option>
                    <option value="RENEWED">Renewed</option>
                  </select>
                </div>
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Currency</label>
                  <select {...register('currency')} className="select select-bordered select-sm w-full">
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Contract Value</label>
                  <input {...register('value')} type="number" step="0.01" min="0" className={INPUT} placeholder="e.g. 500000" />
                </div>
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Account ID</label>
                  <input {...register('accountId')} className={INPUT} placeholder="Account UUID" />
                </div>
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Start Date</label>
                  <input {...register('startDate')} type="date" className={INPUT} />
                </div>
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">End Date</label>
                  <input {...register('endDate')} type="date" className={INPUT} />
                </div>
              </div>
            </div>

            {/* Terms */}
            <div className={CARD}>
              <div className={cn(SEC, 'mb-4')} style={{ backgroundColor: '#3b5e1f' }}>
                <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
                </svg>
                Terms &amp; Conditions
              </div>
              <div className={FL}>
                <label className="text-xs font-medium text-gray-600">Contract Terms</label>
                <textarea
                  {...register('terms')}
                  rows={6}
                  className="textarea textarea-bordered w-full text-sm"
                  placeholder="Enter contract terms, conditions, and SLAs..."
                />
              </div>
            </div>

            {/* Services checklist */}
            <div className={CARD}>
              <div className={cn(SEC, 'mb-4')} style={{ backgroundColor: '#2d4a16' }}>
                <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
                Services in Scope
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SERVICES.map((svc) => (
                  <label key={svc} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" className="checkbox checkbox-sm" style={{ accentColor: '#507d2a' }} />
                    <span className="text-sm text-gray-700">{svc}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="w-72 flex flex-col gap-4">
            {/* Renewal settings */}
            <div className={CARD}>
              <div className={cn(SEC, 'mb-4')} style={{ backgroundColor: '#507d2a' }}>
                <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Renewal Settings
              </div>
              <div className="flex flex-col gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input {...register('autoRenew')} type="checkbox" className="toggle toggle-sm" style={{ accentColor: '#507d2a' }} />
                  <span className="text-sm font-medium text-gray-700">Auto-renew</span>
                </label>
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Notice period (days)</label>
                  <input
                    {...register('renewalNoticeDays')}
                    type="number"
                    min={1}
                    max={180}
                    className={INPUT}
                  />
                  {errors.renewalNoticeDays && (
                    <span className="text-xs text-red-500">{errors.renewalNoticeDays.message}</span>
                  )}
                </div>

                {/* Renewal alert preview */}
                {autoRenew && renewalAlertDate && (
                  <div className="rounded-lg p-3 text-xs" style={{ backgroundColor: '#f0f7e8', border: '1px solid #c8e6a0' }}>
                    <p className="font-semibold text-gray-700 mb-1">Renewal alert will fire on:</p>
                    <p className="font-bold" style={{ color: '#507d2a' }}>{renewalAlertDate}</p>
                    <p className="text-gray-500 mt-1">{noticeDays} days before expiry</p>
                  </div>
                )}
              </div>
            </div>

            {/* Deal link */}
            <div className={CARD}>
              <div className={cn(SEC, 'mb-4')} style={{ backgroundColor: '#507d2a' }}>
                <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101" />
                </svg>
                Link to Deal
              </div>
              <div className={FL}>
                <label className="text-xs font-medium text-gray-600">Deal / Opportunity ID</label>
                <input {...register('dealId')} className={INPUT} placeholder="Deal UUID" />
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
