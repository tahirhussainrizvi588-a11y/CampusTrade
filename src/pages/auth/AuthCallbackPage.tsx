import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { assertSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { forgotPasswordSchema } from '@/src/lib/validation';
import { resendVerificationEmail } from '@/src/services/authService';
import { parseSupabaseCallbackParams } from '@/src/utils/authRedirect';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

type CallbackStatus = 'verifying' | 'success' | 'error';

export default function AuthCallbackPage() {
  useDocumentTitle('Email Verification');
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [status, setStatus] = useState<CallbackStatus>('verifying');
  const [errorMessage, setErrorMessage] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState('');
  const [resendError, setResendError] = useState('');

  const handledKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const callbackKey = `${location.search}|${location.hash}`;
    if (handledKeyRef.current === callbackKey) return;
    handledKeyRef.current = callbackKey;

    let active = true;

    async function processCallback() {
      try {
        assertSupabaseConfigured();
        const parsed = parseSupabaseCallbackParams(location.search, location.hash);

        if (parsed.error || parsed.errorCode) {
          const rawMsg =
            parsed.errorCode === 'otp_expired'
              ? 'otp_expired'
              : parsed.errorDescription || parsed.error || 'Verification failed';
          throw new Error(rawMsg);
        }

        let verifiedEmail: string | undefined;
        let isRecovery = parsed.type === 'recovery' || parsed.next === '/reset-password';

        if (parsed.code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(parsed.code);
          if (error) throw error;
          verifiedEmail = data.user?.email ?? data.session?.user?.email ?? undefined;
        } else if (parsed.tokenHash && parsed.type) {
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: parsed.tokenHash,
            type: parsed.type,
          });
          if (error) throw error;
          verifiedEmail = data.user?.email ?? data.session?.user?.email ?? undefined;
        } else if (parsed.accessToken && parsed.refreshToken) {
          const { data, error } = await supabase.auth.setSession({
            access_token: parsed.accessToken,
            refresh_token: parsed.refreshToken,
          });
          if (error) throw error;
          verifiedEmail = data.user?.email ?? data.session?.user?.email ?? undefined;
        } else {
          // Check if a session was already established (e.g., user revisited callback URL)
          const { data: sessionData } = await supabase.auth.getSession();
          if (!sessionData.session) {
            throw new Error(
              'No verification token was found in this link. Please request a fresh confirmation email.'
            );
          }
          verifiedEmail = sessionData.session.user?.email ?? undefined;
        }

        if (!active) return;

        if (isRecovery) {
          setStatus('success');
          showToast('success', 'Recovery verified', 'Set your new password below.');
          navigate('/reset-password', { replace: true });
          return;
        }

        // Requirement: redirect user to Sign In page with a clear success message
        await supabase.auth.signOut({ scope: 'local' });
        if (!active) return;

        setStatus('success');
        showToast(
          'success',
          'Email verified',
          'Your student account is confirmed. Please sign in.'
        );
        navigate('/login?verified=1', {
          replace: true,
          state: {
            verified: true,
            email: verifiedEmail,
            verifiedMessage:
              'Your email has been verified. Please sign in with your password to continue.',
          },
        });
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMessage(
          getFriendlyErrorMessage(
            err,
            'This verification link is invalid or has expired. Please request a new confirmation email.'
          )
        );
      }
    }

    processCallback();

    return () => {
      active = false;
    };
  }, [location.search, location.hash, navigate, showToast]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = forgotPasswordSchema.safeParse({ email: resendEmail });
    if (!parsed.success) {
      setResendError(parsed.error.issues[0]?.message ?? 'Please enter a valid email address');
      return;
    }

    setResendError('');
    setResendSuccess('');
    setResending(true);
    try {
      await resendVerificationEmail(parsed.data.email);
      setResendSuccess(
        `A fresh verification link has been sent to ${parsed.data.email}. Check your inbox and spam folder.`
      );
      showToast('success', 'Verification email sent', 'Please check your inbox.');
    } catch (err) {
      setResendError(getFriendlyErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {status === 'verifying' && (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
              Verifying your email
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Confirming your CampusTrade verification link...
            </p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
              Email verified
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Redirecting you to Sign In...
            </p>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
              Verification link unavailable
            </h1>
            <p role="alert" className="mt-2 text-sm leading-relaxed text-slate-600">
              {errorMessage}
            </p>

            <form onSubmit={handleResend} className="mt-6 space-y-3 text-left">
              <label
                htmlFor="callback-resend-email"
                className="block text-xs font-medium text-slate-700"
              >
                Resend confirmation email
              </label>
              <div className="flex gap-2">
                <input
                  id="callback-resend-email"
                  type="email"
                  required
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="you@university.edu.pk"
                  className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={resending}
                  className="h-10 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 whitespace-nowrap"
                >
                  {resending ? 'Sending...' : 'Resend'}
                </button>
              </div>
              {resendSuccess && (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  {resendSuccess}
                </p>
              )}
              {resendError && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {resendError}
                </p>
              )}
            </form>

            <div className="mt-6 flex items-center justify-center gap-4 border-t border-slate-100 pt-5 text-sm">
              <Link to="/login" className="font-semibold text-emerald-800 hover:underline">
                Go to Sign In
              </Link>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <Link to="/signup" className="font-medium text-slate-600 hover:text-slate-900">
                Register again
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
