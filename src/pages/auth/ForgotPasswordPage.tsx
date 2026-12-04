import React, { useRef, useState } from 'react';
import { Clock, Loader2 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { PkceContextNotice } from '@/src/components/auth/PkceContextNotice';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { forgotPasswordSchema } from '@/src/lib/validation';
import { sendPasswordResetEmail } from '@/src/services/authService';
import {
  DEFAULT_RESEND_COOLDOWN_SECONDS,
  useEmailCooldown,
} from '@/src/utils/emailCooldown';
import { getFriendlyErrorMessage, parseAuthRateLimitError } from '@/src/utils/errors';

export default function ForgotPasswordPage() {
  useDocumentTitle('Forgot Password');
  const location = useLocation();
  const initialEmail = (location.state as { email?: string } | null)?.email ?? '';
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [rateLimitMessage, setRateLimitMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);

  const {
    remainingSeconds: resendCooldownSeconds,
    isCoolingDown: isResendCoolingDown,
    startCooldown: startResendCooldown,
  } = useEmailCooldown('password_reset', email);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitInFlightRef.current || submitting) return;

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid email');
      setRateLimitMessage('');
      return;
    }

    setValidationError('');
    setRateLimitMessage('');
    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(parsed.data.email);
      startResendCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
      setSent(true);
    } catch (err) {
      const rateInfo = parseAuthRateLimitError(err);
      if (rateInfo.isRateLimit) {
        startResendCooldown(rateInfo.retryAfterSeconds ?? DEFAULT_RESEND_COOLDOWN_SECONDS);
        setRateLimitMessage(rateInfo.message);
      } else {
        setValidationError(getFriendlyErrorMessage(err));
      }
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="font-display text-2xl font-bold text-slate-900">Reset your password</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Enter your email address and we will send you a secure password reset link.
        </p>

        <PkceContextNotice path="/forgot-password" />

        {sent ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              Reset link sent to <span className="font-semibold">{email}</span>. Check your inbox
              and spam folder, and open the newest link in this browser.
            </div>
            <button
              type="button"
              disabled={isResendCoolingDown}
              onClick={() => setSent(false)}
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isResendCoolingDown
                ? `Send another reset link in ${resendCooldownSeconds}s`
                : 'Send another reset link'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-800">
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (validationError) setValidationError('');
                  if (rateLimitMessage) setRateLimitMessage('');
                }}
                placeholder="you@university.edu.pk"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
              />
            </div>

            {rateLimitMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
              >
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{rateLimitMessage}</span>
              </div>
            )}

            {validationError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                {validationError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {submitting ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          <Link to="/login" className="font-medium text-emerald-800 hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
