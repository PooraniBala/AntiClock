/**
 * ACTV-11: New Task modal.
 */
import React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useCreateTask } from '../hooks/use-tasks';
import { cn } from '../../../lib/cn';

const TaskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  description: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  dueDate: z.string().optional(),
  assigneeId: z.string().optional(),
});

type TaskFormData = z.infer<typeof TaskSchema>;

interface NewTaskModalProps {
  onClose: () => void;
}

const INPUT = 'input input-sm input-bordered w-full border-gray-200 focus:border-[#507d2a] focus:outline-none';
const SELECT = 'select select-sm select-bordered w-full border-gray-200 focus:border-[#507d2a]';
const LABEL = 'text-xs font-semibold text-gray-600 mb-0.5 block';
const FIELD = 'space-y-1';

export function NewTaskModal({ onClose }: NewTaskModalProps): React.ReactElement {
  const { mutateAsync, isPending } = useCreateTask();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TaskFormData>({
    resolver: zodResolver(TaskSchema),
    defaultValues: { priority: 'MEDIUM' },
  });

  const onSubmit = async (data: TaskFormData): Promise<void> => {
    await mutateAsync({
      ...data,
      dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : undefined,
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
                <path strokeLinecap="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-gray-900">New Task</h3>
          </div>
          <button onClick={onClose} className="btn btn-sm btn-ghost btn-circle" aria-label="Close">✕</button>
        </div>

        {/* Form */}
        <form id="new-task-form" onSubmit={handleSubmit(onSubmit)} className="p-5 space-y-4">
          <div className={FIELD}>
            <label className={LABEL}>Title *</label>
            <input {...register('title')} className={INPUT} placeholder="e.g. Send proposal to client" />
            {errors.title && <p className="text-xs text-red-500">{errors.title.message}</p>}
          </div>

          <div className={FIELD}>
            <label className={LABEL}>Description</label>
            <textarea
              {...register('description')}
              className="textarea textarea-sm textarea-bordered w-full border-gray-200 focus:border-[#507d2a] focus:outline-none resize-none"
              rows={2}
              placeholder="Optional description..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className={FIELD}>
              <label className={LABEL}>Priority</label>
              <select {...register('priority')} className={SELECT}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <div className={FIELD}>
              <label className={LABEL}>Due Date</label>
              <input type="date" {...register('dueDate')} className={INPUT} />
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-gray-100">
          <button type="button" onClick={onClose} className="btn btn-sm btn-ghost">Cancel</button>
          <button
            type="submit"
            form="new-task-form"
            disabled={isPending}
            className={cn(
              'btn btn-sm bg-[#507d2a] text-white hover:bg-[#406322] border-none px-5',
              isPending && 'opacity-60 cursor-not-allowed'
            )}
          >
            {isPending ? 'Creating...' : 'Create Task'}
          </button>
        </div>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>
  );
}
