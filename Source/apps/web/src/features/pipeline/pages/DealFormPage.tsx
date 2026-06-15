/**
 * PIPE-13: Deal create/edit form — mirrors form-04-deal.html
 * Basics, stage pill, probability slider, Cancel → pipeline kanban.
 */
import React, { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useDeal, useCreateOpportunity, useUpdateOpportunity, usePipelines } from '../hooks/usePipeline';
import { cn } from '../../../lib/cn';
import type { Pipeline, Stage } from '../api/pipelineApi';

const DealSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  value: z.coerce.number().min(0, 'Value must be non-negative'),
  probability: z.coerce.number().min(0).max(100),
  pipeline_id: z.string().optional().nullable(),
  stage_id: z.string().optional().nullable(),
  account_id: z.string().optional().nullable(),
  contact_id: z.string().optional().nullable(),
  close_date: z.string().optional().nullable(),
  service_type: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
});

type DealForm = z.infer<typeof DealSchema>;

// Layout constants
const FL = 'flex flex-col gap-1';
const INPUT = 'input input-bordered w-full text-[13px]';
const CARD = 'bg-white rounded-xl shadow-sm p-5';
const SEC = 'text-[13px] font-semibold text-gray-700 mb-3 flex items-center gap-2';

export function DealFormPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id) && id !== 'new';
  const navigate = useNavigate();

  const { data: existing } = useDeal(isEdit ? (id ?? '') : '');
  const { data: pipelinesData } = usePipelines();
  const pipelines = (pipelinesData as unknown as Pipeline[] | undefined) ?? [];

  const createOpp = useCreateOpportunity();
  const updateOpp = useUpdateOpportunity();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DealForm>({ resolver: zodResolver(DealSchema) });

  useEffect(() => {
    if (existing && isEdit) {
      const e = existing as unknown as {
        title: string; value: number; probability: number;
        pipelineId: string | null; stageId: string | null;
        accountId: string | null; contactId: string | null;
        closeDate: string | null; serviceType: string | null; description: string | null;
      };
      reset({
        title: e.title,
        value: e.value,
        probability: e.probability,
        pipeline_id: e.pipelineId,
        stage_id: e.stageId,
        account_id: e.accountId,
        contact_id: e.contactId,
        close_date: e.closeDate ? e.closeDate.slice(0, 10) : null,
        service_type: e.serviceType,
        description: e.description,
      });
    }
  }, [existing, isEdit, reset]);

  const selectedPipelineId = watch('pipeline_id');
  const selectedPipeline = pipelines.find((p) => p.id === selectedPipelineId);
  const stages: Stage[] = selectedPipeline?.stages ?? [];
  const selectedStageId = watch('stage_id');
  const probability = watch('probability') ?? 0;

  const onSubmit = async (data: DealForm): Promise<void> => {
    const { pipeline_id, stage_id, account_id, contact_id, close_date, ...rest } = data;
    const payload = {
      ...rest,
      pipeline_id: pipeline_id ?? undefined,
      stage_id: stage_id ?? undefined,
      account_id: account_id ?? undefined,
      contact_id: contact_id ?? undefined,
      close_date: close_date ?? undefined,
    };
    if (isEdit && id) {
      await updateOpp.mutateAsync({ id, payload });
    } else {
      await createOpp.mutateAsync(payload);
    }
    navigate('/pipeline');
  };

  useSetHeaderActions(
    <div className="flex items-center gap-2">
      <button
        className="btn btn-sm btn-ghost text-gray-600"
        onClick={() => navigate('/pipeline')}
        type="button"
      >
        Cancel
      </button>
      <button
        type="submit"
        form="deal-form"
        className="btn btn-sm bg-[#507d2a] text-white hover:bg-[#3e6020] border-none"
        disabled={isSubmitting}
      >
        {isSubmitting ? 'Saving...' : isEdit ? 'Update Deal' : 'Create Deal'}
      </button>
    </div>,
    [isEdit, isSubmitting, navigate],
  );

  return (
    <PageShell
      title={isEdit ? 'Edit Deal' : 'New Deal'}
      subtitle={isEdit ? 'Update deal details' : 'Create a new opportunity'}
    >
      <form id="deal-form" onSubmit={handleSubmit(onSubmit)}>
        <div className="flex gap-5 flex-col lg:flex-row">
          {/* Main column */}
          <div className="flex-1 flex flex-col gap-4">
            {/* Basics */}
            <div className={CARD}>
              <p className={SEC}>
                <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: '#507d2a' }}>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="white" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </span>
                Deal Basics
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={cn(FL, 'sm:col-span-2')}>
                  <label className="text-[12px] text-gray-500 font-medium">Deal Title *</label>
                  <input {...register('title')} className={INPUT} placeholder="e.g. Cloud Migration — Acme Corp" />
                  {errors.title && <p className="text-[11px] text-red-500">{errors.title.message}</p>}
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500 font-medium">Value (₹) *</label>
                  <input {...register('value')} type="number" className={INPUT} placeholder="500000" />
                  {errors.value && <p className="text-[11px] text-red-500">{errors.value.message}</p>}
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500 font-medium">Close Date</label>
                  <input {...register('close_date')} type="date" className={INPUT} />
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500 font-medium">Service Type</label>
                  <input {...register('service_type')} className={INPUT} placeholder="e.g. Cloud, Consulting" />
                </div>
              </div>
            </div>

            {/* Pipeline & Stage */}
            <div className={CARD}>
              <p className={SEC}>
                <span className="w-7 h-7 rounded-lg bg-blue-500 flex items-center justify-center">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="white" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </span>
                Pipeline & Stage
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <div className={FL}>
                  <label className="text-[12px] text-gray-500 font-medium">Pipeline</label>
                  <select {...register('pipeline_id')} className="select select-bordered w-full text-[13px]">
                    <option value="">-- Select Pipeline --</option>
                    {pipelines.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              {/* Stage pills */}
              {stages.length > 0 && (
                <div>
                  <label className="text-[12px] text-gray-500 font-medium block mb-2">Stage</label>
                  <div className="flex flex-wrap gap-2">
                    {stages.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setValue('stage_id', s.id);
                          setValue('probability', Number(s.probability));
                        }}
                        className={cn(
                          'px-3 py-1 rounded-full text-[12px] font-medium border transition-all',
                          selectedStageId === s.id
                            ? 'bg-[#507d2a] text-white border-[#507d2a]'
                            : 'border-gray-200 text-gray-600 hover:border-[#507d2a]',
                        )}
                        data-testid={`stage-pill-${s.id}`}
                      >
                        {s.name}
                        {s.probability ? ` (${s.probability}%)` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Probability */}
            <div className={CARD}>
              <p className={SEC}>
                <span className="w-7 h-7 rounded-lg bg-purple-500 flex items-center justify-center">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="white" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M7 12l3-3 3 3 4-4" />
                  </svg>
                </span>
                Win Probability
              </p>
              <div className="flex items-center gap-4">
                <input
                  {...register('probability')}
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  className="range range-sm flex-1"
                  style={{ accentColor: '#507d2a' }}
                />
                <span className="text-[18px] font-bold text-[#507d2a] w-14 text-right">
                  {probability}%
                </span>
              </div>
              {errors.probability && (
                <p className="text-[11px] text-red-500 mt-1">{errors.probability.message}</p>
              )}
            </div>

            {/* Description */}
            <div className={CARD}>
              <p className={SEC}>Notes / Description</p>
              <textarea
                {...register('description')}
                rows={3}
                className="textarea textarea-bordered w-full text-[13px]"
                placeholder="Add deal description, notes, or requirements..."
              />
            </div>
          </div>

          {/* Sidebar */}
          <div className="w-full lg:w-72 flex flex-col gap-4">
            <div className={CARD}>
              <p className={SEC}>Links</p>
              <div className="flex flex-col gap-3">
                <div className={FL}>
                  <label className="text-[12px] text-gray-500 font-medium">Account ID</label>
                  <input {...register('account_id')} className={INPUT} placeholder="Account UUID" />
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-500 font-medium">Contact ID</label>
                  <input {...register('contact_id')} className={INPUT} placeholder="Contact UUID" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
    </PageShell>
  );
}
