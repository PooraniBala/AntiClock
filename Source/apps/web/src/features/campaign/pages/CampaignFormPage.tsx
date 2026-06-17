/**
 * CAMP-10: Campaign create/edit form — mirrors form-09-campaign.html
 */
import React, { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCampaign, useCreateCampaign, useUpdateCampaign } from '../hooks/use-campaigns';
import { cn } from '../../../lib/cn';

const CAMPAIGN_TYPES = ['EMAIL', 'SOCIAL', 'EVENT', 'WEBINAR', 'SMS', 'CONTENT', 'PAID'] as const;
const CAMPAIGN_STATUSES = ['DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'] as const;

const campaignSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  type: z.enum(CAMPAIGN_TYPES),
  status: z.enum(CAMPAIGN_STATUSES),
  description: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  budget: z.number().nonnegative().optional().or(z.literal('')),
});

type FormValues = z.infer<typeof campaignSchema>;

const FL = 'flex flex-col gap-1';
const INPUT = 'input input-bordered w-full bg-white';
const CARD = 'bg-white rounded-xl p-5 shadow-sm border border-gray-200 mb-4';
const SEC = (color: string) =>
  `flex items-center gap-2 mb-4 font-semibold text-sm text-gray-700 pb-2 border-b border-gray-100 ${color}`;

const TYPE_LABELS: Record<string, string> = {
  EMAIL: 'Email', SOCIAL: 'Social', EVENT: 'Event',
  WEBINAR: 'Webinar', SMS: 'SMS', CONTENT: 'Content', PAID: 'Paid',
};

// Health checklist items for estimated metrics
const HEALTH_CHECKS = [
  'Clear campaign goal defined',
  'Target audience identified',
  'Email subject line tested',
  'CTA is compelling and visible',
  'Tracking UTM parameters set',
];

export function CampaignFormPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);

  const { data: existing } = useCampaign(id ?? '');
  const { mutateAsync: createCampaign, isPending: creating } = useCreateCampaign();
  const { mutateAsync: updateCampaign, isPending: updating } = useUpdateCampaign();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(campaignSchema),
    defaultValues: {
      name: '',
      type: 'EMAIL',
      status: 'DRAFT',
      description: '',
      startDate: '',
      endDate: '',
      budget: '' as unknown as number,
    },
  });

  useEffect(() => {
    if (existing) {
      reset({
        name: existing.name,
        type: existing.type,
        status: existing.status,
        description: existing.description ?? '',
        startDate: existing.startDate ? existing.startDate.substring(0, 10) : '',
        endDate: existing.endDate ? existing.endDate.substring(0, 10) : '',
        budget: (existing.budget ?? '') as unknown as number,
      });
    }
  }, [existing, reset]);

  const selectedType = watch('type');
  const budget = watch('budget');

  const onSubmit = async (values: FormValues): Promise<void> => {
    const { budget: rawBudget, ...rest } = values;
    const payload = {
      ...rest,
      budget: rawBudget === '' ? undefined : Number(rawBudget),
      startDate: values.startDate ? new Date(values.startDate).toISOString() : undefined,
      endDate: values.endDate ? new Date(values.endDate).toISOString() : undefined,
    };

    if (isEdit && id) {
      await updateCampaign({ id, payload });
    } else {
      await createCampaign(payload);
    }
    navigate('/campaigns');
  };

  const isPending = creating || updating;

  return (
    <div className="p-6 min-h-screen bg-[#f4f5f0]">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            {isEdit ? 'Edit Campaign' : 'New Campaign'}
          </h1>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => navigate('/campaigns')}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="campaign-form"
              className="btn btn-primary"
              disabled={isPending}
            >
              {isPending && <span className="loading loading-spinner loading-xs" />}
              {isEdit ? 'Save Changes' : 'Create Campaign'}
            </button>
          </div>
        </div>

        <form id="campaign-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="flex gap-5">
            {/* Main column */}
            <div className="flex-1">
              {/* Basic Info */}
              <div className={CARD}>
                <div className={SEC('text-[#507d2a]')}>
                  <div className="w-6 h-6 rounded bg-[#507d2a] flex items-center justify-center">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </div>
                  Campaign Details
                </div>

                <div className={FL}>
                  <label className="label-text font-medium text-gray-700">Campaign Name *</label>
                  <input
                    {...register('name')}
                    className={cn(INPUT, errors.name && 'input-error')}
                    placeholder="e.g. Q3 Lead Nurture — IT Sector"
                  />
                  {errors.name && <span className="text-error text-xs">{errors.name.message}</span>}
                </div>

                <div className="mt-4">
                  <label className="label-text font-medium text-gray-700 mb-2 block">Campaign Type</label>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Campaign type">
                    {CAMPAIGN_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={cn(
                          'px-3 py-1.5 rounded-full text-sm font-medium border transition-colors',
                          selectedType === t
                            ? 'bg-[#507d2a] text-white border-[#507d2a]'
                            : 'bg-white text-gray-600 border-gray-300 hover:border-[#507d2a]'
                        )}
                        onClick={() => setValue('type', t)}
                      >
                        {TYPE_LABELS[t]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={cn(FL, 'mt-4')}>
                  <label className="label-text font-medium text-gray-700">Description</label>
                  <textarea
                    {...register('description')}
                    className="textarea textarea-bordered w-full bg-white"
                    rows={3}
                    placeholder="Describe the campaign goals and strategy..."
                  />
                </div>
              </div>

              {/* Schedule */}
              <div className={CARD}>
                <div className={SEC('text-blue-600')}>
                  <div className="w-6 h-6 rounded bg-blue-600 flex items-center justify-center">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  Schedule
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className={FL}>
                    <label className="label-text font-medium text-gray-700">Start Date</label>
                    <input
                      type="date"
                      {...register('startDate')}
                      className={INPUT}
                    />
                  </div>
                  <div className={FL}>
                    <label className="label-text font-medium text-gray-700">End Date</label>
                    <input
                      type="date"
                      {...register('endDate')}
                      className={INPUT}
                    />
                  </div>
                </div>
              </div>

              {/* Status */}
              <div className={CARD}>
                <div className={FL}>
                  <label className="label-text font-medium text-gray-700">Status</label>
                  <select {...register('status')} className="select select-bordered w-full bg-white">
                    {CAMPAIGN_STATUSES.map((s) => (
                      <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <div className="w-72 shrink-0">
              {/* Budget */}
              <div className={CARD}>
                <div className={SEC('text-green-600')}>
                  <div className="w-6 h-6 rounded bg-green-600 flex items-center justify-center">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  Budget (₹)
                </div>
                <input
                  type="number"
                  {...register('budget', { valueAsNumber: true })}
                  className={INPUT}
                  placeholder="e.g. 50000"
                  min="0"
                  step="1000"
                />
                {budget && Number(budget) > 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    ≈ {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(budget))}
                  </p>
                )}
              </div>

              {/* Health Checklist */}
              <div className={CARD}>
                <div className={SEC('text-orange-500')}>
                  <div className="w-6 h-6 rounded bg-orange-500 flex items-center justify-center">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  Health Checklist
                </div>
                <ul className="space-y-2">
                  {HEALTH_CHECKS.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                      <span className="w-4 h-4 mt-0.5 rounded-full border-2 border-gray-300 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Estimated Metrics */}
              <div className={CARD}>
                <div className={SEC('text-purple-600')}>
                  <div className="w-6 h-6 rounded bg-purple-600 flex items-center justify-center">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  Estimated Metrics
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-gray-600">
                    <span>Avg Open Rate</span>
                    <span className="font-medium text-gray-900">~22%</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Avg Click Rate</span>
                    <span className="font-medium text-gray-900">~3.5%</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Est. Conversions</span>
                    <span className="font-medium text-gray-900">~1.2%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
