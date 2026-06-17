/**
 * PROJ-12: Project create/edit form — mirrors form-06-project.html
 * Basics, timeline/budget, dynamic milestones, Jira toggle.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useProject, useCreateProject, useUpdateProject } from '../hooks/use-projects';
import { cn } from '../../../lib/cn';

// ── Zod Schema ────────────────────────────────────────────────────────────────

const MilestoneRowSchema = z.object({
  name: z.string().min(1, 'Required'),
  dueDate: z.string().optional(),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'DELAYED']).optional(),
});

const ProjectFormSchema = z.object({
  name: z.string().min(1, 'Project name is required'),
  description: z.string().optional(),
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED', 'DELAYED']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  budget: z.string().optional(),
  accountId: z.string().optional(),
  dealId: z.string().optional(),
  enableJira: z.boolean().optional(),
  jiraProjectKey: z.string().optional(),
  milestones: z.array(MilestoneRowSchema).optional(),
});

type ProjectFormValues = z.infer<typeof ProjectFormSchema>;

// ── CSS constants ─────────────────────────────────────────────────────────────
const FL = 'flex flex-col gap-1';
const INPUT = 'input input-bordered input-sm w-full';
const CARD = 'bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4';
const SEC = (color: string) =>
  `flex items-center gap-2 text-sm font-semibold text-white px-3 py-2 rounded-lg mb-3 ${color}`;

export function ProjectFormPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id;

  const { data: existing } = useProject(id ?? '');
  const createMut = useCreateProject();
  const updateMut = useUpdateProject();

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(ProjectFormSchema),
    defaultValues: {
      status: 'PLANNING',
      milestones: [],
      enableJira: false,
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'milestones' });
  const enableJira = watch('enableJira');

  useEffect(() => {
    if (existing) {
      reset({
        name: existing.name,
        description: existing.description ?? '',
        status: existing.status,
        startDate: existing.startDate
          ? new Date(existing.startDate).toISOString().slice(0, 10)
          : '',
        endDate: existing.endDate
          ? new Date(existing.endDate).toISOString().slice(0, 10)
          : '',
        budget: existing.budget ?? '',
        accountId: existing.accountId ?? '',
        dealId: existing.dealId ?? '',
        milestones: (existing.milestones ?? []).map((m) => ({
          name: m.name,
          dueDate: m.dueDate ? new Date(m.dueDate).toISOString().slice(0, 10) : '',
          status: m.status,
        })),
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: ProjectFormValues): Promise<void> => {
    // Destructure UI-only fields before backend call
    const { enableJira: _e, jiraProjectKey: _jk, milestones: _ms, ...backendPayload } = values;

    if (isEdit && id) {
      await updateMut.mutateAsync({ id, payload: backendPayload });
    } else {
      await createMut.mutateAsync(backendPayload);
    }
    navigate('/projects');
  };

  const isLoading = createMut.isPending || updateMut.isPending || isSubmitting;

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">
          {isEdit ? 'Edit Project' : 'New Project'}
        </h1>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => navigate('/projects')}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="project-form"
            className="btn btn-sm text-white"
            style={{ backgroundColor: '#507d2a' }}
            disabled={isLoading}
            data-testid="save-btn"
          >
            {isLoading ? <span className="loading loading-spinner loading-xs" /> : 'Save Project'}
          </button>
        </div>
      </div>

      <form id="project-form" onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Main column */}
          <div className="flex-1 space-y-5">
            {/* Basics */}
            <div className={CARD}>
              <div className={SEC('bg-[#507d2a]')}>
                <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                Project Basics
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={cn(FL, 'md:col-span-2')}>
                  <label className="text-xs font-medium text-gray-600">Project Name *</label>
                  <input
                    {...register('name')}
                    className={cn(INPUT, errors.name && 'input-error')}
                    placeholder="e.g., ERP Modernization"
                    data-testid="field-name"
                  />
                  {errors.name && <span className="text-xs text-red-500">{errors.name.message}</span>}
                </div>

                <div className={cn(FL, 'md:col-span-2')}>
                  <label className="text-xs font-medium text-gray-600">Description</label>
                  <textarea
                    {...register('description')}
                    className="textarea textarea-bordered textarea-sm w-full"
                    rows={3}
                    placeholder="Brief description of the project..."
                  />
                </div>

                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Status</label>
                  <select {...register('status')} className="select select-bordered select-sm w-full">
                    <option value="PLANNING">Planning</option>
                    <option value="ACTIVE">Active</option>
                    <option value="ON_HOLD">On Hold</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                    <option value="DELAYED">Delayed</option>
                  </select>
                </div>

                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Account ID</label>
                  <input
                    {...register('accountId')}
                    className={INPUT}
                    placeholder="Account UUID"
                  />
                </div>
              </div>
            </div>

            {/* Timeline & Budget */}
            <div className={CARD}>
              <div className={SEC('bg-blue-600')}>
                <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Timeline & Budget
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Start Date</label>
                  <input type="date" {...register('startDate')} className={INPUT} />
                </div>
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">End Date</label>
                  <input type="date" {...register('endDate')} className={INPUT} />
                </div>
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Budget (₹)</label>
                  <input
                    {...register('budget')}
                    className={INPUT}
                    placeholder="e.g., 5000000"
                    type="number"
                    step="0.01"
                  />
                </div>
              </div>
            </div>

            {/* Dynamic Milestones */}
            <div className={CARD}>
              <div className={SEC('bg-purple-600')}>
                <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                </svg>
                Milestones
              </div>

              <div className="space-y-3" data-testid="milestone-rows">
                {fields.map((field, idx) => (
                  <div key={field.id} className="flex gap-2 items-end" data-testid={`milestone-row-${idx}`}>
                    <div className={cn(FL, 'flex-1')}>
                      {idx === 0 && <label className="text-xs font-medium text-gray-600">Milestone</label>}
                      <input
                        {...register(`milestones.${idx}.name`)}
                        className={cn(INPUT, errors.milestones?.[idx]?.name && 'input-error')}
                        placeholder="Milestone name"
                      />
                    </div>
                    <div className={cn(FL, 'w-36')}>
                      {idx === 0 && <label className="text-xs font-medium text-gray-600">Due Date</label>}
                      <input
                        type="date"
                        {...register(`milestones.${idx}.dueDate`)}
                        className={INPUT}
                      />
                    </div>
                    <div className={cn(FL, 'w-36')}>
                      {idx === 0 && <label className="text-xs font-medium text-gray-600">Status</label>}
                      <select
                        {...register(`milestones.${idx}.status`)}
                        className="select select-bordered select-sm w-full"
                      >
                        <option value="PENDING">Pending</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="DELAYED">Delayed</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-red-400 mb-0.5"
                      onClick={() => remove(idx)}
                      data-testid={`remove-milestone-${idx}`}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-[#507d2a]"
                  onClick={() => append({ name: '', dueDate: '', status: 'PENDING' })}
                  data-testid="add-milestone-btn"
                >
                  + Add Milestone
                </button>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="w-72 space-y-5">
            {/* Jira Integration toggle */}
            <div className={CARD}>
              <div className={SEC('bg-blue-500')}>
                <svg className="w-4 h-4" fill="none" stroke="white" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                Jira Integration
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="enableJira"
                  {...register('enableJira')}
                  className="checkbox checkbox-sm"
                  data-testid="jira-toggle"
                />
                <label htmlFor="enableJira" className="text-sm text-gray-700">Enable Jira sync</label>
              </div>
              {enableJira && (
                <div className={FL}>
                  <label className="text-xs font-medium text-gray-600">Jira Project Key</label>
                  <input
                    {...register('jiraProjectKey')}
                    className={INPUT}
                    placeholder="e.g., CRM"
                    data-testid="jira-project-key"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
