import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { cn } from '../../../lib/cn';

const TwoFASchema = z.object({
  code: z
    .string()
    .length(6, 'Code must be 6 digits')
    .regex(/^\d+$/, 'Code must be numeric'),
});

type TwoFAForm = z.infer<typeof TwoFASchema>;

export function TwoFAPage(): React.ReactElement {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { email?: string; password?: string } | null;

  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TwoFAForm>({ resolver: zodResolver(TwoFASchema) });

  const onSubmit = async (data: TwoFAForm) => {
    if (!state?.email || !state?.password) {
      navigate('/login', { replace: true });
      return;
    }
    setServerError(null);
    setSubmitting(true);
    try {
      await login(state.email, state.password, data.code);
      navigate('/', { replace: true });
    } catch (err: unknown) {
      const anyErr = err as { message?: string };
      setServerError(anyErr?.message ?? 'Invalid code');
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
              <path strokeLinecap="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <div>
            <p className="font-bold text-[16px] text-gray-900 leading-tight">IT CRM</p>
            <p className="text-[12px] text-gray-400 leading-tight">Two-Factor Authentication</p>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-1">Enter your code</h1>
        <p className="text-sm text-gray-500 mb-6">
          Open your authenticator app and enter the 6-digit code.
        </p>

        {serverError && (
          <div className="alert alert-error mb-4 text-sm py-2">
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div>
            <label className="block text-[13px] font-medium text-gray-700 mb-1">Authentication code</label>
            <input
              {...register('code')}
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              autoComplete="one-time-code"
              className={cn(
                'w-full px-3 py-2 text-[13px] text-center tracking-widest border rounded-[10px] outline-none transition-colors',
                'focus:ring-2 focus:ring-[#507d2a] focus:border-[#507d2a]',
                errors.code ? 'border-red-400' : 'border-gray-300'
              )}
            />
            {errors.code && <p className="text-xs text-red-500 mt-1">{errors.code.message}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn w-full text-white text-[14px] font-semibold rounded-[10px]"
            style={{ background: '#507d2a', border: 'none' }}
          >
            {submitting ? <span className="loading loading-spinner loading-sm" /> : 'Verify'}
          </button>
        </form>

        <p className="text-center text-[13px] text-gray-500 mt-6">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="text-[#507d2a] font-medium hover:underline"
          >
            Back to login
          </button>
        </p>
      </div>
    </div>
  );
}
