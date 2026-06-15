/**
 * ACTV-11: Log Activity modal.
 */
import React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLogActivity } from '../hooks/use-activities';
import { cn } from '../../../lib/cn';

const ActivitySchema = z.object({
  type: z.enum(['CALL', 'EMAIL', 'MEETING', 'DEMO', 'FOLLOW_UP', 'NOTE', 'TASK', 'OTHER']),
  subject: z.string().min(1, 'Subject is required').max(255),
  body: z.string().optional(),
  occurredAt: z.string().optional(),
  durationMins: z.coerce.number().int().min(0).optional(),
  relatedToType: z.string().optional(),
  relatedToId: z.string().optional(),
});

type ActivityFormData = z.infer<typeof ActivitySchema>;

interface LogActivityModalProps {
  onClose: () => void;
}

const INPUT = 'input input-sm input-bordered w-full border-gray-200 focus:border-[#507d2a] focus:outline-none';
const SELECT = 'select select-sm select-bordered w-full border-gray-200 focus:border-[#507d2a]';
const LABEL = 'text-xs font-semibold text-gray-600 mb-0.5 block';
const FIELD = 'space-y-1';

export function LogActivityModal({ onClose }: LogActivityModalProps): React.ReactElement {
  const { mutateAsync, isPending } = useLogActivity();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ActivityFormData>({
    resolver: zodResolver(ActivitySchema),
    defaultValues: { type: 'CALL' },
  });

  const onSubmit = async (data: ActivityFormData): Promise<void> => {
    await mutateAsync({
      ...data,
      durationMins: data.durationMins ?? undefined,
      occurredAt: data.occurredAt ? new Date(data.occurredAt).toISOString() : undefined,
    });
    onClose();
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-md rounded-2xl p-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#507d2a] flex items-center justify-center">
              <svg className="w-4 h-4" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-gray-900">Log Activity</h3>
          </div>
          <button onClick={onClose} className="btn btn-sm btn-ghost btn-circle" aria-label="Close">✕</button>
        </div>

        {/* Form */}
        <form id="log-activity-form" onSubmit={handleSubmit(onSubmit)} className="p-5 space-y-4">
          <div className={FIELD}>
            <label className={LABEL}>Type *</label>
            <select {...register('type')} className={SELECT}>
              {['CALL', 'EMAIL', 'MEETING', 'DEMO', 'FOLLOW_UP', 'NOTE', 'TASK', 'OTHER'].map((t) => (
                <option key={t} value={t}>{t.replace('_', ' ')}</option>
              ))}
            </select>
          </div>

          <div className={FIELD}>
            <label className={LABEL}>Subject *</label>
            <input {...register('subject')} className={INPUT} placeholder="e.g. Discovery call with Acme Corp" />
            {errors.subject && <p className="text-xs text-red-500">{errors.subject.message}</p>}
          </div>

          <div className={FIELD}>
            <label className={LABEL}>Notes</label>
            <textarea
              {...register('body')}
              className="textarea textarea-sm textarea-bordered w-full border-gray-200 focus:border-[#507d2a] focus:outline-none resize-none"
              rows={3}
              placeholder="Add notes..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className={FIELD}>
              <label className={LABEL}>Date & Time</label>
              <input type="datetime-local" {...register('occurredAt')} className={INPUT} />
            </div>
            <div className={FIELD}>
              <label className={LABEL}>Duration (min)</label>
              <input type="number" {...register('durationMins')} className={INPUT} placeholder="30" min="0" />
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-gray-100">
          <button type="button" onClick={onClose} className="btn btn-sm btn-ghost">Cancel</button>
          <button
            type="submit"
            form="log-activity-form"
            disabled={isPending}
            className={cn(
              'btn btn-sm bg-[#507d2a] text-white hover:bg-[#406322] border-none px-5',
              isPending && 'opacity-60 cursor-not-allowed'
            )}
          >
            {isPending ? 'Saving...' : 'Log Activity'}
          </button>
        </div>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>
  );
}
