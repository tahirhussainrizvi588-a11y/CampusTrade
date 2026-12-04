import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { loginSchema } from '@/src/lib/validation';
import { signInWithEmail } from '@/src/services/authService';
import { useToast } from '@/src/context/ToastContext';
import { getFriendlyErrorMessage } from '@/src/utils/errors';
import { safeInternalPath } from '@/src/utils/format';

interface LoginLocationState {
  from?: string;
  verified?: boolean;
  passwordReset?: boolean;
  email?: string;
  verifiedMessage?: string;
}

const AUTH_ROUTES = new Set([
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/auth/callback',
]);

export default function LoginPage() {
  useDocumentTitle('Sign In');
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const locationState = (location.state as LoginLocationState | null) ?? null;
  const isVerifiedBanner = Boolean(
    locationState?.verified || searchParams.get('verified') === '1'
  );
  const isPasswordResetBanner = Boolean(
    locationState?.passwordReset || searchParams.get('reset') === '1'
  );
  const verifiedMessage =
    locationState?.verifiedMessage ??
    'Your email has been verified. Please sign in to continue.';

  const [email, setEmail] = useState(locationState?.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const rawFrom = safeInternalPath(locationState?.from, '/dashboard');
  const fromPathOnly = rawFrom.split('?')[0];
  const redirectTo = AUTH_ROUTES.has(fromPathOnly) ? '/dashboard' : rawFrom;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your credentials');
      setNeedsEmailConfirm(false);
      return;
    }

    setError('');
    setNeedsEmailConfirm(false);
    setSubmitting(true);
    try {
      await signInWithEmail(parsed.data.email, parsed.data.password);
      showToast('success', 'Welcome back to CampusTrade');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const rawMessage = (err as { message?: string } | null)?.message ?? '';
      setNeedsEmailConfirm(rawMessage.includes('Email not confirmed'));
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="font-display text-2xl font-bold text-slate-900">Sign in to CampusTrade</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Access your campus listings, messages, and purchase requests.
        </p>

        {isVerifiedBanner && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{verifiedMessage}</span>
          </div>
        )}

        {isPasswordResetBanner && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>Your password has been updated. Please sign in with your new password.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-800">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu.pk"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-800">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-emerald-800 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <p>{error}</p>
              {needsEmailConfirm && (
                <Link
                  to="/verify-email"
                  state={{ email: email.trim() }}
                  className="mt-1.5 inline-block font-semibold text-rose-900 underline"
                >
                  Resend verification email
                </Link>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-11 w-full rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          New to CampusTrade?{' '}
          <Link to="/signup" className="font-semibold text-emerald-800 hover:underline">
            Create student account
          </Link>
        </p>
      </div>
    </div>
  );
}
