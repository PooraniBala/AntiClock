import React, { useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAccount, useCreateAccount, useUpdateAccount, useAccounts } from '../hooks/useAccounts';
import { Header } from '../../../components/layout/Header';
import { PageShell } from '../../../components/layout/PageShell';
import { cn } from '../../../lib/cn';
import type { Account } from '../api/accountApi';

// ─── Shared CSS constants ────────────────────────────────────────────────────
const FL = 'flex flex-col gap-1';
const INPUT = 'w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-[13px] text-gray-800 outline-none focus:border-[#507d2a] focus:bg-white transition-colors';
const LABEL = 'text-[11px] font-bold text-gray-400 uppercase tracking-wide';
const CARD = 'bg-white rounded-2xl p-5';
const SHADOW = '0 1px 3px rgba(0,0,0,0.07),0 4px 12px rgba(0,0,0,0.05)';
const SEC = 'text-[13px] font-extrabold text-gray-700 pb-2 mb-4 border-b-2 border-green-50 flex items-center gap-2';

const AccountSchema = z.object({
  name: z.string().min(1, 'Company name is required'),
  industry: z.string().optional(),
  website: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  tier: z.enum(['STRATEGIC', 'ENTERPRISE', 'MID_MARKET', 'SMB', 'STARTUP']).default('SMB'),
  annualRevenue: z.number().optional(),
  employeeCount: z.number().int().optional(),
  notes: z.string().optional(),
  parentId: z.string().optional(),
  // UI-only display field
  parentName: z.string().optional(),
});

type AccountFormData = z.infer<typeof AccountSchema>;

const TIERS = [
  { value: 'STRATEGIC', label: 'Strategic', desc: 'Top 10 accounts' },
  { value: 'ENTERPRISE', label: 'Enterprise', desc: '>₹50L ACV' },
  { value: 'MID_MARKET', label: 'Mid-Market', desc: '₹10L–₹50L ACV' },
  { value: 'SMB', label: 'SMB', desc: '<₹10L ACV' },
  { value: 'STARTUP', label: 'Startup', desc: 'Early-stage' },
] as const;

const INDUSTRIES = [
  'IT Services', 'BFSI', 'Manufacturing', 'Healthcare', 'Retail / E-Commerce',
  'Telecom', 'Government / PSU', 'Logistics', 'Other',
];

export function AccountFormPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();

  const { data: existing } = useAccount(id ?? '');
  const { data: accountsData } = useAccounts();
  const allAccounts: Account[] = (accountsData as { accounts: Account[] } | undefined)?.accounts ?? [];

  const createMutation = useCreateAccount();
  const updateMutation = useUpdateAccount(id ?? '');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<AccountFormData>({
    resolver: zodResolver(AccountSchema),
    defaultValues: { tier: 'SMB' },
  });

  const selectedTier = watch('tier');

  useEffect(() => {
    if (existing && isEdit) {
      const acc = existing as unknown as Account;
      reset({
        name: acc.name,
        industry: acc.industry ?? '',
        website: acc.website ?? '',
        phone: acc.phone ?? '',
        email: acc.email ?? '',
        tier: (acc.tier as AccountFormData['tier']) ?? 'SMB',
        annualRevenue: acc.annualRevenue ? Number(acc.annualRevenue) : undefined,
        employeeCount: acc.employeeCount ?? undefined,
        notes: acc.notes ?? '',
        parentId: acc.parentId ?? '',
      });
    }
  }, [existing, isEdit, reset]);

  async function onSubmit(formData: AccountFormData): Promise<void> {
    // Destructure out UI-only fields
    const { parentName: _parentName, ...rest } = formData;
    void _parentName;
    const payload = {
      ...rest,
      email: rest.email || undefined,
      parentId: rest.parentId || undefined,
      website: rest.website || undefined,
      industry: rest.industry || undefined,
    };

    try {
      if (isEdit) {
        await updateMutation.mutateAsync(payload);
      } else {
        await createMutation.mutateAsync(payload);
      }
      navigate('/accounts');
    } catch {
      // Errors shown via mutation state
    }
  }

  const headerActions = (
    <div className="flex gap-2">
      <Link
        to="/accounts"
        className="px-4 py-2 rounded-xl text-[13px] font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200"
      >
        Cancel
      </Link>
      <button
        type="submit"
        form="account-form"
        disabled={isSubmitting}
        className="px-5 py-2 rounded-xl text-[13px] font-semibold text-white disabled:opacity-50"
        style={{ background: '#507d2a' }}
      >
        {isSubmitting ? 'Saving...' : isEdit ? 'Update Account' : 'Save Account'}
      </button>
    </div>
  );

  return (
    <PageShell>
      <Header
        title={isEdit ? 'Edit Account' : 'New Account'}
        actions={headerActions}
      />
      <main className="flex-1 p-6 overflow-x-hidden">
        <form id="account-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="max-w-5xl mx-auto grid grid-cols-3 gap-5">
            {/* Left 2/3 */}
            <div className="col-span-2 flex flex-col gap-4">

              {/* Company Profile */}
              <div className={CARD} style={{ boxShadow: SHADOW }}>
                <div className={SEC} style={{ color: '#507d2a' }}>
                  <svg className="w-4 h-4" fill="none" stroke="#507d2a" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  Company Profile
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className={cn(FL, 'col-span-2')}>
                    <label className={cn(LABEL, 'after:content-["_*"] after:text-red-500')}>Company / Account Name</label>
                    <input className={INPUT} placeholder="e.g. Infosys Limited" {...register('name')} />
                    {errors.name && <p className="text-[11px] text-red-500">{errors.name.message}</p>}
                  </div>
                  <div className={FL}>
                    <label className={LABEL}>Industry</label>
                    <select className={INPUT} {...register('industry')}>
                      <option value="">Select industry...</option>
                      {INDUSTRIES.map((ind) => (
                        <option key={ind} value={ind}>{ind}</option>
                      ))}
                    </select>
                  </div>
                  <div className={FL}>
                    <label className={LABEL}>Employee Count</label>
                    <input
                      className={INPUT}
                      type="number"
                      placeholder="e.g. 5000"
                      {...register('employeeCount', { valueAsNumber: true })}
                    />
                  </div>
                  <div className={FL}>
                    <label className={LABEL}>Website</label>
                    <input className={INPUT} type="url" placeholder="https://..." {...register('website')} />
                  </div>
                  <div className={FL}>
                    <label className={LABEL}>Phone</label>
                    <input className={INPUT} type="tel" placeholder="+91 ..." {...register('phone')} />
                  </div>
                  <div className={cn(FL, 'col-span-2')}>
                    <label className={LABEL}>Email</label>
                    <input className={INPUT} type="email" placeholder="contact@company.com" {...register('email')} />
                    {errors.email && <p className="text-[11px] text-red-500">{errors.email.message}</p>}
                  </div>
                  <div className={cn(FL, 'col-span-2')}>
                    <label className={LABEL}>Parent Account</label>
                    <select
                      className={INPUT}
                      onChange={(e) => setValue('parentId', e.target.value)}
                      defaultValue=""
                    >
                      <option value="">— None (top-level account) —</option>
                      {allAccounts
                        .filter((a) => a.id !== id)
                        .map((a) => (
                          <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                    </select>
                    <p className="text-[11px] text-gray-400 mt-1">Select if this is a subsidiary or business unit.</p>
                  </div>
                </div>
              </div>

              {/* Account Classification (Tier) */}
              <div className={CARD} style={{ boxShadow: SHADOW }}>
                <div className={SEC} style={{ color: '#507d2a' }}>
                  <svg className="w-4 h-4" fill="none" stroke="#507d2a" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                  Account Classification
                </div>
                <p className={cn(LABEL, 'mb-2', 'after:content-["_*"] after:text-red-500')}>Account Tier</p>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
                  {TIERS.map((t) => (
                    <label
                      key={t.value}
                      className={cn(
                        'border-[1.5px] rounded-xl p-3 cursor-pointer transition-all flex flex-col items-start gap-1',
                        selectedTier === t.value
                          ? 'border-[#507d2a] bg-green-50'
                          : 'border-gray-200 hover:border-[#507d2a] hover:bg-green-50'
                      )}
                    >
                      <input type="radio" value={t.value} {...register('tier')} className="sr-only" />
                      <span className="text-[12px] font-bold text-gray-800">{t.label}</span>
                      <span className="text-[11px] text-gray-400">{t.desc}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Financial Details */}
              <div className={CARD} style={{ boxShadow: SHADOW }}>
                <div className={SEC} style={{ color: '#507d2a' }}>
                  <svg className="w-4 h-4" fill="none" stroke="#507d2a" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Financial Details
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className={FL}>
                    <label className={LABEL}>Annual Revenue (₹)</label>
                    <input
                      className={INPUT}
                      type="number"
                      placeholder="e.g. 10000000"
                      {...register('annualRevenue', { valueAsNumber: true })}
                    />
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div className={CARD} style={{ boxShadow: SHADOW }}>
                <div className={SEC} style={{ color: '#507d2a' }}>
                  <svg className="w-4 h-4" fill="none" stroke="#507d2a" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h7" />
                  </svg>
                  Notes
                </div>
                <textarea
                  className={INPUT}
                  rows={4}
                  placeholder="Add any notes about this account..."
                  {...register('notes')}
                />
              </div>
            </div>

            {/* Right sidebar */}
            <div className="col-span-1 flex flex-col gap-4">
              <div className={CARD} style={{ boxShadow: SHADOW }}>
                <div className={SEC} style={{ color: '#507d2a' }}>Quick Tips</div>
                <ul className="text-[12px] text-gray-500 space-y-2 list-disc list-inside">
                  <li>Strategic accounts get dedicated account managers.</li>
                  <li>Health score is auto-computed from activity, tickets and deals.</li>
                  <li>Use Parent Account for subsidiaries / divisions.</li>
                </ul>
              </div>
            </div>
          </div>
        </form>
      </main>
    </PageShell>
  );
}
