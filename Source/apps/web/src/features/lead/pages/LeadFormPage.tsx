/**
 * LEAD-12 · Lead create/edit form.
 * Live score panel + duplicate warning.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useLead, useCreateLead, useUpdateLead, useLeadDuplicates } from '../hooks/use-leads';
import { cn } from '../../../lib/cn';

// ── Constants ────────────────────────────────────────────────────────────────
const FL = 'flex flex-col gap-1';
const INPUT = 'input input-sm input-bordered w-full';
const CARD = 'bg-white rounded-xl shadow-sm p-5';
const SEC = 'text-[13px] font-semibold text-gray-700 mb-3 flex items-center gap-2';

const SOURCE_OPTIONS = [
  'WEBSITE', 'REFERRAL', 'COLD_CALL', 'EMAIL_CAMPAIGN',
  'SOCIAL_MEDIA', 'TRADE_SHOW', 'PARTNER', 'INBOUND', 'OTHER',
];
const STATUS_OPTIONS = [
  'NEW', 'CONTACTED', 'QUALIFIED', 'MQL', 'SQL', 'NURTURING', 'DISQUALIFIED',
];

// ── Zod schema ────────────────────────────────────────────────────────────────
const LeadFormSchema = z.object({
  first_name: z.string().min(1, 'First name required'),
  last_name: z.string().min(1, 'Last name required'),
  email: z.string().email('Valid email required'),
  phone: z.string().optional(),
  company: z.string().optional(),
  job_title: z.string().optional(),
  source: z.string().min(1, 'Source required'),
  status: z.string().optional(),
  estimated_value: z.string().optional(),
  notes: z.string().optional(),
  utm_source: z.string().optional(),
  utm_medium: z.string().optional(),
  utm_campaign: z.string().optional(),
});

type LeadFormValues = z.infer<typeof LeadFormSchema>;

// ── Score panel ───────────────────────────────────────────────────────────────
function ScorePanel({ score }: { score: number }): React.ReactElement {
  const color = score >= 70 ? '#059669' : score >= 40 ? '#d97706' : '#6b7280';
  const pct = Math.min(score, 100);
  return (
    <div className={CARD}>
      <p className={SEC}>
        <span className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: '#e9f2e0' }}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="#507d2a" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </span>
        Lead Score
      </p>
      <div className="flex items-end gap-2 mb-3">
        <span className="text-[36px] font-bold" style={{ color }}>{score}</span>
        <span className="text-gray-400 text-[12px] mb-2">/ 100</span>
      </div>
      <div className="w-full bg-gray-100 rounded-full h-2">
        <div
          className="h-2 rounded-full transition-all"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <p className="text-[11px] text-gray-400 mt-2">
        {score >= 70 ? 'Hot lead — follow up immediately' :
         score >= 40 ? 'Warm lead — nurture' : 'Cold lead'}
      </p>
    </div>
  );
}

// ── Main form ────────────────────────────────────────────────────────────────
export function LeadFormPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const [liveScore, setLiveScore] = useState(0);

  const { data: existing } = useLead(id ?? '');
  const { data: duplicates } = useLeadDuplicates(id ?? '');
  const createMutation = useCreateLead();
  const updateMutation = useUpdateLead(id ?? '');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(LeadFormSchema),
    defaultValues: { source: 'OTHER', status: 'NEW' },
  });

  // Populate form in edit mode
  useEffect(() => {
    if (existing) {
      reset({
        first_name: existing.first_name,
        last_name: existing.last_name,
        email: existing.email,
        phone: existing.phone ?? '',
        company: existing.company ?? '',
        job_title: existing.job_title ?? '',
        source: existing.source,
        status: existing.status,
        estimated_value: existing.estimated_value ?? '',
        notes: existing.notes ?? '',
        utm_source: existing.utm_source ?? '',
        utm_medium: existing.utm_medium ?? '',
        utm_campaign: existing.utm_campaign ?? '',
      });
      setLiveScore(existing.score);
    }
  }, [existing, reset]);

  // Live-score heuristic (client-side approximation)
  const source = watch('source');
  const jobTitle = watch('job_title');
  const estimatedValue = watch('estimated_value');
  useEffect(() => {
    let s = 0;
    if (source === 'WEBSITE' || source === 'REFERRAL') s += 20;
    if (jobTitle && /(cto|ceo|vp|director|head)/i.test(jobTitle)) s += 25;
    if (estimatedValue && parseFloat(estimatedValue) > 100000) s += 15;
    if (isEdit && existing) s = existing.score; // use server score in edit
    setLiveScore(Math.min(s, 100));
  }, [source, jobTitle, estimatedValue, existing, isEdit]);

  const onSubmit = async (values: LeadFormValues): Promise<void> => {
    // Strip UI-only display fields before sending
    const payload = { ...values };
    if (isEdit && id) {
      await updateMutation.mutateAsync(payload);
    } else {
      await createMutation.mutateAsync(payload);
    }
    navigate('/leads');
  };

  // Header actions — external submit button
  useSetHeaderActions(
    <div className="flex gap-2">
      <button className="btn btn-sm btn-ghost" onClick={() => navigate('/leads')}>
        Cancel
      </button>
      <button
        type="submit"
        form="lead-form"
        className="btn btn-sm text-white"
        style={{ background: '#507d2a' }}
        disabled={isSubmitting}
      >
        {isSubmitting ? 'Saving…' : isEdit ? 'Update Lead' : 'Create Lead'}
      </button>
    </div>,
    [isEdit, isSubmitting],
  );

  return (
    <PageShell
      title={isEdit ? 'Edit Lead' : 'New Lead'}
      subtitle={isEdit ? 'Update lead information' : 'Capture a new lead'}
    >
      {/* Duplicate warning */}
      {duplicates && duplicates.length > 0 && (
        <div className="mb-4 bg-yellow-50 border border-yellow-200 rounded-xl p-3 flex gap-2 items-start">
          <svg className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <p className="text-[12px] text-yellow-700">
            {duplicates.length} potential duplicate(s) found. Review before saving.
          </p>
        </div>
      )}

      <form id="lead-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="flex flex-col lg:flex-row gap-5">
          {/* Main column */}
          <div className="flex-1 flex flex-col gap-4">
            {/* Basic info */}
            <div className={CARD}>
              <p className={SEC}>
                <span className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: '#e9f2e0' }}>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="#507d2a" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </span>
                Basic Information
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={FL}>
                  <label className="text-[12px] text-gray-500">First Name *</label>
                  <input {...register('first_name')} className={cn(INPUT, errors.first_name && 'border-red-400')} />
                  {errors.first_name && <p className="text-[11px] text-red-500">{errors.first_name.message}</p>}
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500">Last Name *</label>
                  <input {...register('last_name')} className={cn(INPUT, errors.last_name && 'border-red-400')} />
                  {errors.last_name && <p className="text-[11px] text-red-500">{errors.last_name.message}</p>}
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500">Email *</label>
                  <input type="email" {...register('email')} className={cn(INPUT, errors.email && 'border-red-400')} />
                  {errors.email && <p className="text-[11px] text-red-500">{errors.email.message}</p>}
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500">Phone</label>
                  <input {...register('phone')} className={INPUT} placeholder="+91-XXXXX-XXXXX" />
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500">Company</label>
                  <input {...register('company')} className={INPUT} />
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500">Job Title</label>
                  <input {...register('job_title')} className={INPUT} />
                </div>
              </div>
            </div>

            {/* Lead details */}
            <div className={CARD}>
              <p className={SEC}>
                <span className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: '#dbeafe' }}>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="#2563eb" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4-2A1 1 0 018 17v-3.586L3.293 6.707A1 1 0 013 6V4z" />
                  </svg>
                </span>
                Lead Details
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={FL}>
                  <label className="text-[12px] text-gray-500">Source *</label>
                  <select {...register('source')} className={cn('select select-sm select-bordered w-full', errors.source && 'border-red-400')}>
                    {SOURCE_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                  </select>
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500">Status</label>
                  <select {...register('status')} className="select select-sm select-bordered w-full">
                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500">Estimated Value (₹)</label>
                  <input type="number" {...register('estimated_value')} className={INPUT} placeholder="e.g. 500000" />
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500">Notes</label>
                  <textarea {...register('notes')} className="textarea textarea-bordered textarea-sm w-full" rows={3} />
                </div>
              </div>
            </div>

            {/* UTM tracking */}
            <div className={CARD}>
              <p className={SEC}>
                <span className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: '#fef3c7' }}>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="#d97706" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </span>
                UTM Tracking
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['utm_source', 'utm_medium', 'utm_campaign'] as const).map((f) => (
                  <div key={f} className={FL}>
                    <label className="text-[12px] text-gray-500">{f.replace('utm_', 'UTM ').replace('_', ' ')}</label>
                    <input {...register(f)} className={INPUT} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="w-full lg:w-72 flex flex-col gap-4">
            <ScorePanel score={liveScore} />
          </div>
        </div>
      </form>
    </PageShell>
  );
}
