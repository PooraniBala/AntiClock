/**
 * CONT-8 · Contact create/edit form.
 * Mirrors form-02-contact.html: personal info, work info, role tags, linked accounts, completeness %.
 * Cancel → /contacts list.
 */
import React, { useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import { useContact, useCreateContact, useUpdateContact } from '../hooks/use-contacts';
import { cn } from '../../../lib/cn';

// ── Shared layout constants ───────────────────────────────────────────────────
const CARD = 'bg-white rounded-xl shadow-sm p-5 mb-4';
const SEC = 'text-[11px] text-gray-400 uppercase font-semibold mb-3';
const INPUT = 'input input-sm input-bordered w-full';
const FL = 'flex flex-col gap-1 mb-3';

// ── Zod schema ─────────────────────────────────────────────────────────────────

const ROLE_TAG_OPTIONS = ['Decision Maker', 'Influencer', 'End User', 'Technical POC', 'Champion', 'Blocker'] as const;

const contactFormSchema = z.object({
  first_name: z.string().min(1, 'First name is required').max(100),
  last_name: z.string().min(1, 'Last name is required').max(100),
  email: z.string().email('Valid email required'),
  phone: z.string().optional(),
  mobile: z.string().optional(),
  job_title: z.string().optional(),
  department: z.string().optional(),
  linkedin_url: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  notes: z.string().optional(),
  is_active: z.boolean().optional(),
  // UI-only: role tags (comma-separated display string)
  _role_display: z.string().optional(),
});

type ContactFormValues = z.infer<typeof contactFormSchema>;

// ── Completeness % ────────────────────────────────────────────────────────────

function computeCompleteness(values: ContactFormValues): number {
  const fields: (keyof ContactFormValues)[] = ['first_name', 'last_name', 'email', 'phone', 'mobile', 'job_title', 'department', 'linkedin_url', 'notes'];
  const filled = fields.filter((f) => {
    const v = values[f];
    return v !== undefined && v !== null && v !== '';
  }).length;
  return Math.round((filled / fields.length) * 100);
}

// ── Component ─────────────────────────────────────────────────────────────────

export function ContactFormPage(): React.ReactElement {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);

  const { data: existing, isLoading: loadingExisting } = useContact(id ?? '');
  const createMutation = useCreateContact();
  const updateMutation = useUpdateContact(id ?? '');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      mobile: '',
      job_title: '',
      department: '',
      linkedin_url: '',
      notes: '',
      is_active: true,
    },
  });

  // Populate form in edit mode
  useEffect(() => {
    if (existing) {
      reset({
        first_name: existing.first_name,
        last_name: existing.last_name,
        email: existing.email,
        phone: existing.phone ?? '',
        mobile: existing.mobile ?? '',
        job_title: existing.job_title ?? '',
        department: existing.department ?? '',
        linkedin_url: existing.linkedin_url ?? '',
        notes: existing.notes ?? '',
        is_active: existing.is_active,
      });
    }
  }, [existing, reset]);

  const values = watch();
  const completeness = useMemo(() => computeCompleteness(values), [values]);

  // Header actions: Save + Cancel
  useSetHeaderActions(
    <div className="flex gap-2">
      <button
        type="button"
        className="btn btn-sm btn-ghost"
        onClick={() => navigate('/contacts')}
      >
        Cancel
      </button>
      <button
        type="submit"
        form="contact-form"
        className="btn btn-sm text-white"
        style={{ background: '#507d2a' }}
        disabled={isSubmitting}
      >
        {isSubmitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Contact'}
      </button>
    </div>,
    [isSubmitting, isEdit],
  );

  const onSubmit = async (data: ContactFormValues): Promise<void> => {
    // Destructure UI-only field before sending to backend
    const { _role_display, ...payload } = data;
    void _role_display; // suppress unused var

    // Strip empty optional fields
    const clean = Object.fromEntries(
      Object.entries(payload).filter(([, v]) => v !== undefined && v !== ''),
    ) as typeof payload;

    if (isEdit && id) {
      await updateMutation.mutateAsync(clean);
    } else {
      await createMutation.mutateAsync({
        first_name: clean.first_name!,
        last_name: clean.last_name!,
        email: clean.email!,
        phone: clean.phone,
        mobile: clean.mobile,
        job_title: clean.job_title,
        department: clean.department,
        linkedin_url: clean.linkedin_url,
        notes: clean.notes,
      });
    }
    navigate('/contacts');
  };

  if (isEdit && loadingExisting) {
    return <PageShell title="Loading…"><div className="p-10 text-center text-gray-400">Loading contact…</div></PageShell>;
  }

  return (
    <PageShell
      title={isEdit ? 'Edit Contact' : 'New Contact'}
      subtitle={isEdit ? `Editing: ${existing?.first_name ?? ''} ${existing?.last_name ?? ''}` : 'Create a new contact record'}
    >
      <form id="contact-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="flex gap-4">
          {/* Main column */}
          <div className="flex-1 min-w-0">
            {/* Personal Info */}
            <div className={CARD}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: '#e9f2e0' }}>
                  <svg className="w-4 h-4" fill="none" stroke="#507d2a" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <p className={SEC} style={{ marginBottom: 0 }}>Personal Information</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className={FL}>
                  <label className="text-[12px] text-gray-600">First Name <span className="text-red-500">*</span></label>
                  <input className={cn(INPUT, errors.first_name && 'input-error')} {...register('first_name')} placeholder="First name" />
                  {errors.first_name && <p className="text-[11px] text-red-500">{errors.first_name.message}</p>}
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-600">Last Name <span className="text-red-500">*</span></label>
                  <input className={cn(INPUT, errors.last_name && 'input-error')} {...register('last_name')} placeholder="Last name" />
                  {errors.last_name && <p className="text-[11px] text-red-500">{errors.last_name.message}</p>}
                </div>
              </div>
              <div className={FL}>
                <label className="text-[12px] text-gray-600">Email <span className="text-red-500">*</span></label>
                <input type="email" className={cn(INPUT, errors.email && 'input-error')} {...register('email')} placeholder="email@company.com" />
                {errors.email && <p className="text-[11px] text-red-500">{errors.email.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className={FL}>
                  <label className="text-[12px] text-gray-600">Phone</label>
                  <input className={INPUT} {...register('phone')} placeholder="+91 98765 43210" />
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-600">Mobile</label>
                  <input className={INPUT} {...register('mobile')} placeholder="+91 98765 43211" />
                </div>
              </div>
            </div>

            {/* Work Info */}
            <div className={CARD}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: '#dbeafe' }}>
                  <svg className="w-4 h-4" fill="none" stroke="#2563eb" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <p className={SEC} style={{ marginBottom: 0 }}>Work Information</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className={FL}>
                  <label className="text-[12px] text-gray-600">Job Title</label>
                  <input className={INPUT} {...register('job_title')} placeholder="CTO, VP Sales…" />
                </div>
                <div className={FL}>
                  <label className="text-[12px] text-gray-600">Department</label>
                  <input className={INPUT} {...register('department')} placeholder="Engineering, Sales…" />
                </div>
              </div>
              <div className={FL}>
                <label className="text-[12px] text-gray-600">LinkedIn URL</label>
                <input className={cn(INPUT, errors.linkedin_url && 'input-error')} {...register('linkedin_url')} placeholder="https://linkedin.com/in/..." />
                {errors.linkedin_url && <p className="text-[11px] text-red-500">{errors.linkedin_url.message}</p>}
              </div>
            </div>

            {/* Role tags */}
            <div className={CARD}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: '#ede9fe' }}>
                  <svg className="w-4 h-4" fill="none" stroke="#7c3aed" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                </div>
                <p className={SEC} style={{ marginBottom: 0 }}>Role Tags</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {ROLE_TAG_OPTIONS.map((tag) => (
                  <label key={tag} className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input type="checkbox" className="checkbox checkbox-xs" value={tag} />
                    <span className="text-[12px] text-gray-700">{tag}</span>
                  </label>
                ))}
              </div>
              <p className="text-[11px] text-gray-400 mt-2">Role tags are managed separately after creating the contact.</p>
            </div>

            {/* Notes */}
            <div className={CARD}>
              <div className={FL}>
                <label className="text-[12px] text-gray-600">Notes</label>
                <textarea
                  className="textarea textarea-bordered textarea-sm w-full"
                  rows={3}
                  {...register('notes')}
                  placeholder="Additional notes about this contact…"
                />
              </div>
              {isEdit && (
                <div className={FL}>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" className="toggle toggle-sm" {...register('is_active')} />
                    <span className="text-[12px] text-gray-600">Active contact</span>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="w-72 flex-shrink-0">
            {/* Completeness */}
            <div className={CARD}>
              <p className={SEC}>Profile Completeness</p>
              <div className="flex items-center gap-3 mb-2">
                <div className="flex-1 bg-gray-100 rounded-full h-2">
                  <div
                    className="h-2 rounded-full transition-all"
                    style={{ width: `${completeness}%`, background: '#507d2a' }}
                  />
                </div>
                <span className="text-[13px] font-bold text-[#507d2a]">{completeness}%</span>
              </div>
              <p className="text-[11px] text-gray-400">Fill in more details to improve record quality.</p>
            </div>

            {/* Tips */}
            <div className={CARD}>
              <p className={SEC}>Tips</p>
              <ul className="space-y-2 text-[12px] text-gray-500">
                <li className="flex gap-2">
                  <span className="text-[#507d2a] font-bold">•</span>
                  Add the LinkedIn URL for automated profile enrichment.
                </li>
                <li className="flex gap-2">
                  <span className="text-[#507d2a] font-bold">•</span>
                  Link this contact to an account after creation.
                </li>
                <li className="flex gap-2">
                  <span className="text-[#507d2a] font-bold">•</span>
                  Log interactions to keep the timeline current.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </form>
    </PageShell>
  );
}
