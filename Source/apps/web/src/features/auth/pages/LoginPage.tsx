import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { cn } from '../../../lib/cn';

const LoginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof LoginSchema>;

export function LoginPage(): React.ReactElement {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname ?? '/';

  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginForm>({ resolver: zodResolver(LoginSchema) });

  const onSubmit = async (data: LoginForm) => {
    setServerError(null);
    setSubmitting(true);
    try {
      const result = await login(data.email, data.password);
      if (result.requires2fa) {
        navigate('/2fa', { state: { email: data.email, password: data.password } });
      } else {
        navigate(from, { replace: true });
      }
    } catch (err: unknown) {
      const anyErr = err as { message?: string };
      setServerError(anyErr?.message ?? 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f5f0] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-sm p-8 w-full max-w-md">
        {/* Logo */}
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

        <h1 className="text-2xl font-bold text-gray-900 mb-1">Sign in</h1>
        <p className="text-sm text-gray-500 mb-6">Enter your credentials to continue</p>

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

          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-[13px] text-[#507d2a] hover:underline">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn w-full text-white text-[14px] font-semibold rounded-[10px]"
            style={{ background: '#507d2a', border: 'none' }}
          >
            {submitting ? <span className="loading loading-spinner loading-sm" /> : 'Sign in'}
          </button>
        </form>

        <p className="text-center text-[13px] text-gray-500 mt-6">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="text-[#507d2a] font-medium hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
