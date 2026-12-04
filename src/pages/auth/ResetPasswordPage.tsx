import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { resetPasswordSchema } from '@/src/lib/validation';
import { updateUserPassword } from '@/src/services/authService';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

export default function ResetPasswordPage() {
  useDocumentTitle('Choose New Password');
  const navigate = useNavigate();
  const { session, loading: authLoading, clearPasswordRecovery } = useAuth();
  const { showToast } = useToast();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);
  const [resetComplete, setResetComplete] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | undefined>(undefined);
  const [hasDirectSession, setHasDirectSession] = useState<boolean>(false);
  const [checkingSession, setCheckingSession] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    if (session) {
      setHasDirectSession(true);
      setVerifiedEmail(session.user?.email ?? undefined);
      setCheckingSession(false);
      return;
    }

    if (authLoading) return;

    if (!isSupabaseConfigured) {
      setCheckingSession(false);
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setHasDirectSession(Boolean(data.session));
        setVerifiedEmail(data.session?.user?.email ?? undefined);
      })
      .catch(() => {
        if (!active) return;
        setHasDirectSession(false);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [session, authLoading]);

  const activeSessionAvailable = Boolean(session) || hasDirectSession;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitInFlightRef.current || submitting) return;

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid password');
      return;
    }

    setError('');
    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      const userEmail = session?.user?.email ?? verifiedEmail;
      await updateUserPassword(parsed.data.password);
      clearPasswordRecovery();
      setResetComplete(true);
      showToast('success', 'Password updated', 'Please sign in with your new password.');

      // End temporary recovery session only AFTER updateUser succeeds
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);

      window.setTimeout(() => {
        navigate('/login?reset=1', {
          replace: true,
          state: {
            passwordReset: true,
            email: userEmail,
          },
        });
      }, 900);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  if (authLoading || checkingSession) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4 py-12">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-800" aria-hidden="true" />
          <p className="text-sm text-slate-600">Checking your password recovery session...</p>
        </div>
      </div>
    );
  }

  if (resetComplete) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Password updated successfully
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your new password has been saved. Redirecting you to Sign In...
          </p>
          <div className="mt-5">
            <Link
              to="/login?reset=1"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-emerald-800 px-5 text-sm font-semibold text-white hover:bg-emerald-900"
            >
              Go to Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!activeSessionAvailable) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Recovery Link Expired or Invalid
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Your password recovery session is missing or has expired. Request a new reset link from
            this browser and open the newest email link here.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to="/forgot-password"
              className="inline-flex h-11 items-center justify-center rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900"
            >
              Request New Reset Link
            </Link>
            <Link
              to="/login"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-stone-50"
            >
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="font-display text-2xl font-bold text-slate-900">Set a new password</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Choose a strong password (at least 8 characters) for your CampusTrade student account.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-slate-800">
              New password
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="confirm-password" className="block text-sm font-medium text-slate-800">
              Confirm new password
            </label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {submitting ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
