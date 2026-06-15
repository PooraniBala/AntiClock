/**
 * TICK-8: Ticket Form page — mirrors form-05-ticket.html
 * Priority cards (Critical/High/Medium/Low), category radio cards, channel pills, SLA preview sidebar.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCreateTicket } from '../hooks/use-tickets';
import { cn } from '../../../lib/cn';
import type { TicketPriority, TicketChannel } from '../api/ticket-api';

// ── Zod schema ────────────────────────────────────────────────────────────────

const TicketFormSchema = z.object({
  subject: z.string().min(1, 'Subject is required').max(255),
  description: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  channel: z.enum(['EMAIL', 'PHONE', 'PORTAL', 'CHAT', 'MANUAL']).default('EMAIL'),
  // UI-only: not sent to backend
  category: z.enum(['BUG', 'FEATURE_REQUEST', 'SUPPORT', 'BILLING', 'GENERAL', 'ONBOARDING']).default('SUPPORT'),
});

type TicketFormValues = z.infer<typeof TicketFormSchema>;

// ── SLA reference times ───────────────────────────────────────────────────────

const SLA_TIMES: Record<TicketPriority, { response: string; resolution: string }> = {
  CRITICAL: { response: '1 hour', resolution: '4 hours' },
  HIGH: { response: '4 hours', resolution: '8 hours' },
  MEDIUM: { response: '8 hours', resolution: '24 hours' },
  LOW: { response: '24 hours', resolution: '72 hours' },
};

const PRIORITY_OPTIONS: { value: TicketPriority; label: string; sub: string; color: string }[] = [
  { value: 'CRITICAL', label: 'Critical', sub: 'System down', color: 'border-red-400 text-red-600' },
  { value: 'HIGH', label: 'High', sub: 'Major impact', color: 'border-orange-400 text-orange-600' },
  { value: 'MEDIUM', label: 'Medium', sub: 'Minor impact', color: 'border-amber-400 text-amber-600' },
  { value: 'LOW', label: 'Low', sub: 'Cosmetic/nice-to-have', color: 'border-green-400 text-green-600' },
];

const CATEGORY_OPTIONS = [
  { value: 'BUG', label: 'Incident', icon: '!' },
  { value: 'SUPPORT', label: 'Service Request', icon: '?' },
  { value: 'FEATURE_REQUEST', label: 'Change Request', icon: '↕' },
  { value: 'GENERAL', label: 'Problem', icon: '∞' },
];

const CHANNEL_OPTIONS: { value: TicketChannel; label: string }[] = [
  { value: 'EMAIL', label: 'Email' },
  { value: 'PHONE', label: 'Phone' },
  { value: 'CHAT', label: 'Chat' },
  { value: 'PORTAL', label: 'Portal' },
  { value: 'MANUAL', label: 'Walk-in' },
];

export function TicketFormPage(): React.ReactElement {
  const navigate = useNavigate();
  const createTicket = useCreateTicket();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<TicketFormValues>({
    resolver: zodResolver(TicketFormSchema),
    defaultValues: {
      priority: 'MEDIUM',
      channel: 'EMAIL',
      category: 'SUPPORT',
    },
  });

  const priority = watch('priority');
  const channel = watch('channel');
  const category = watch('category');
  const sla = SLA_TIMES[priority];

  const onSubmit = async (values: TicketFormValues): Promise<void> => {
    // Destructure category out — UI-only field
    const { category: _cat, ...apiPayload } = values;
    await createTicket.mutateAsync(apiPayload);
    navigate('/tickets');
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6 flex items-center gap-3">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/tickets')}>
          ← Back
        </button>
        <h1 className="text-xl font-bold text-gray-900">New Ticket</h1>
      </div>

      <form id="ticket-form" onSubmit={handleSubmit(onSubmit)}>
        <div className="flex gap-6">
          {/* Main column */}
          <div className="flex-1 space-y-5">
            {/* Subject */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Subject <span className="text-red-500">*</span>
              </label>
              <input
                {...register('subject')}
                className="input input-bordered w-full"
                placeholder="Brief description of the issue"
                data-testid="ticket-subject"
              />
              {errors.subject && (
                <p className="text-xs text-red-500 mt-1">{errors.subject.message}</p>
              )}
            </div>

            {/* Description */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <label className="block text-sm font-semibold text-gray-700 mb-1">Description</label>
              <textarea
                {...register('description')}
                className="textarea textarea-bordered w-full h-28"
                placeholder="Detailed description, steps to reproduce, error messages..."
                data-testid="ticket-description"
              />
            </div>

            {/* Category — radio cards */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <p className="text-sm font-semibold text-gray-700 mb-3">Category</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="category-cards">
                {CATEGORY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setValue('category', opt.value as TicketFormValues['category'])}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-lg border-2 p-3 text-sm font-medium transition-all',
                      category === opt.value
                        ? 'border-[#507d2a] bg-[#507d2a]/5 text-[#507d2a]'
                        : 'border-gray-200 text-gray-500 hover:border-gray-300',
                    )}
                    data-testid={`category-${opt.value}`}
                  >
                    <span className="text-lg">{opt.icon}</span>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Priority cards */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <p className="text-sm font-semibold text-gray-700 mb-3">Priority</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="priority-cards">
                {PRIORITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setValue('priority', opt.value)}
                    className={cn(
                      'rounded-lg border-2 p-3 text-left transition-all',
                      priority === opt.value
                        ? `${opt.color} bg-opacity-5`
                        : 'border-gray-200 text-gray-500 hover:border-gray-300',
                    )}
                    data-testid={`priority-${opt.value}`}
                  >
                    <p className={cn('text-sm font-bold', priority === opt.value ? opt.color.split(' ')[1] : '')}>
                      {opt.label}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">{opt.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Channel pills */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <p className="text-sm font-semibold text-gray-700 mb-3">Channel</p>
              <div className="flex flex-wrap gap-2" data-testid="channel-pills">
                {CHANNEL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setValue('channel', opt.value)}
                    className={cn(
                      'rounded-full px-4 py-1 text-sm font-medium border transition-all',
                      channel === opt.value
                        ? 'bg-[#507d2a] text-white border-[#507d2a]'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300',
                    )}
                    data-testid={`channel-${opt.value}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* SLA Preview sidebar */}
          <div className="w-72 space-y-4">
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">SLA Preview</h3>
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-gray-500">First Response</p>
                  <p className="text-base font-bold text-gray-900" data-testid="sla-response">
                    {sla.response}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Resolution Target</p>
                  <p className="text-base font-bold text-gray-900" data-testid="sla-resolution">
                    {sla.resolution}
                  </p>
                </div>
              </div>
              <p className="text-xs text-gray-400 mt-4">Based on selected priority</p>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2">
              <button
                type="submit"
                form="ticket-form"
                className="btn w-full text-white"
                style={{ backgroundColor: '#507d2a' }}
                disabled={createTicket.isPending}
                data-testid="submit-btn"
              >
                {createTicket.isPending ? 'Creating...' : 'Create Ticket'}
              </button>
              <button
                type="button"
                className="btn btn-ghost w-full"
                onClick={() => navigate('/tickets')}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
