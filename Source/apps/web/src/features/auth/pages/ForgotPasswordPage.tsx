import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import apiClient from '../../../lib/apiClient';
import { cn } from '../../../lib/cn';

const ForgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email'),
});

type ForgotPasswordForm = z.infer<typeof ForgotPasswordSchema>;

export function ForgotPasswordPage(): React.ReactElement {
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordForm>({ resolver: zodResolver(ForgotPasswordSchema) });

  const onSubmit = async (data: ForgotPasswordForm) => {
    setServerError(null);
    setSubmitting(true);
    try {
      await apiClient.post('/v1/auth/forgot-password', { email: data.email });
      setSuccess(true);
    } catch (err: unknown) {
      const anyErr = err as { message?: string };
      setServerError(anyErr?.message ?? 'Failed to send reset link');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f5f0] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-sm p-8 w-full max-w-sm">
        <div className="flex items-center gap-3 mb-8">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: '#507d2a' }}
          >
            <svg className="w-6 h-6" fill="none" stroke="white" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <p className="font-bold text-[16px] text-gray-900 leading-tight">IT CRM</p>
            <p className="text-[12px] text-gray-400 leading-tight">Password Reset</p>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-1">Forgot password?</h1>
        <p className="text-sm text-gray-500 mb-6">
          Enter your email and we will send a reset link.
        </p>

        {success ? (
          <div className="alert alert-success text-sm py-3">
            <span>Reset link sent — check your email.</span>
          </div>
        ) : (
          <>
            {serverError && (
              <div className="alert alert-error mb-4 text-sm py-2">
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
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

              <button
                type="submit"
                disabled={submitting}
                className="btn w-full text-white text-[14px] font-semibold rounded-[10px]"
                style={{ background: '#507d2a', border: 'none' }}
              >
                {submitting ? <span className="loading loading-spinner loading-sm" /> : 'Send reset link'}
              </button>
            </form>
          </>
        )}

        <p className="text-center text-[13px] text-gray-500 mt-6">
          <Link to="/login" className="text-[#507d2a] font-medium hover:underline">
            Back to login
          </Link>
        </p>
      </div>
    </div>
  );
}
