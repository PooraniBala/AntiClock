import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { cn } from '../../../lib/cn';

const RegisterSchema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  email: z.string().email('Enter a valid email'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain an uppercase letter')
    .regex(/[0-9]/, 'Must contain a number'),
  role: z.string().min(1, 'Role is required'),
});

type RegisterForm = z.infer<typeof RegisterSchema>;

const ROLES = [
  { value: 'SALES_REP', label: 'Sales Rep' },
  { value: 'SALES_MANAGER', label: 'Sales Manager' },
  { value: 'SUPPORT_AGENT', label: 'Support Agent' },
  { value: 'MARKETING', label: 'Marketing' },
  { value: 'FINANCE', label: 'Finance' },
  { value: 'VIEWER', label: 'Viewer' },
  { value: 'ADMIN', label: 'Admin' },
];

export function RegisterPage(): React.ReactElement {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({ resolver: zodResolver(RegisterSchema) });

  const onSubmit = async (data: RegisterForm) => {
    setServerError(null);
    setSubmitting(true);
    try {
      // Use apiClient directly to register — AuthContext.login handles login path
      const { default: apiClient } = await import('../../../lib/apiClient');
      await apiClient.post('/v1/auth/register', data);
      await refresh();
      navigate('/', { replace: true });
    } catch (err: unknown) {
      const anyErr = err as { message?: string };
      setServerError(anyErr?.message ?? 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f5f0] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-sm p-8 w-full max-w-md">
        <div className="flex items-center gap-3 mb-8">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: '#507d2a' }}
          >
            <svg className="w-6 h-6" fill="none" stroke="white" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <p className="font-bold text-[16px] text-gray-900 leading-tight">IT CRM</p>
            <p className="text-[12px] text-gray-400 leading-tight">IT Services Platform</p>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-1">Create account</h1>
        <p className="text-sm text-gray-500 mb-6">Fill in your details to get started</p>

        {serverError && (
          <div className="alert alert-error mb-4 text-sm py-2">
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-[13px] font-medium text-gray-700 mb-1">First name</label>
              <input
                {...register('first_name')}
                type="text"
                placeholder="Ravi"
                className={cn(
                  'w-full px-3 py-2 text-[13px] border rounded-[10px] outline-none transition-colors',
                  'focus:ring-2 focus:ring-[#507d2a] focus:border-[#507d2a]',
                  errors.first_name ? 'border-red-400' : 'border-gray-300'
                )}
              />
              {errors.first_name && <p className="text-xs text-red-500 mt-1">{errors.first_name.message}</p>}
            </div>
            <div className="flex-1">
              <label className="block text-[13px] font-medium text-gray-700 mb-1">Last name</label>
              <input
                {...register('last_name')}
                type="text"
                placeholder="Sharma"
                className={cn(
                  'w-full px-3 py-2 text-[13px] border rounded-[10px] outline-none transition-colors',
                  'focus:ring-2 focus:ring-[#507d2a] focus:border-[#507d2a]',
                  errors.last_name ? 'border-red-400' : 'border-gray-300'
                )}
              />
              {errors.last_name && <p className="text-xs text-red-500 mt-1">{errors.last_name.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-gray-700 mb-1">Email</label>
            <input
              {...register('email')}
              type="email"
              placeholder="you@company.com"
              className={cn(
                'w-full px-3 py-2 text-[13px] border rounded-[10px] outline-none transition-colors',
                'focus:ring-2 focus:ring-[#507d2a] focus:border-[#507d2a]',
                errors.email ? 'border-red-400' : 'border-gray-300'
              )}
            />
            {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-[13px] font-medium text-gray-700 mb-1">Password</label>
            <input
              {...register('password')}
              type="password"
              placeholder="••••••••"
              className={cn(
                'w-full px-3 py-2 text-[13px] border rounded-[10px] outline-none transition-colors',
                'focus:ring-2 focus:ring-[#507d2a] focus:border-[#507d2a]',
                errors.password ? 'border-red-400' : 'border-gray-300'
              )}
            />
            {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password.message}</p>}
          </div>

          <div>
            <label className="block text-[13px] font-medium text-gray-700 mb-1">Role</label>
            <select
              {...register('role')}
              className={cn(
                'w-full px-3 py-2 text-[13px] border rounded-[10px] outline-none transition-colors bg-white',
                'focus:ring-2 focus:ring-[#507d2a] focus:border-[#507d2a]',
                errors.role ? 'border-red-400' : 'border-gray-300'
              )}
            >
              <option value="">Select a role</option>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            {errors.role && <p className="text-xs text-red-500 mt-1">{errors.role.message}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn w-full text-white text-[14px] font-semibold rounded-[10px] mt-2"
            style={{ background: '#507d2a', border: 'none' }}
          >
            {submitting ? <span className="loading loading-spinner loading-sm" /> : 'Create account'}
          </button>
        </form>

        <p className="text-center text-[13px] text-gray-500 mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-[#507d2a] font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
