import React, { useEffect, useRef, useState } from 'react';
import { Clock, Loader2, MailCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { PkceContextNotice } from '@/src/components/auth/PkceContextNotice';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { forgotPasswordSchema } from '@/src/lib/validation';
import { resendVerificationEmail } from '@/src/services/authService';
import {
  DEFAULT_RESEND_COOLDOWN_SECONDS,
  useEmailCooldown,
} from '@/src/utils/emailCooldown';
import { getFriendlyErrorMessage, parseAuthRateLimitError } from '@/src/utils/errors';

interface VerifyLocationState {
  email?: string;
  justRegistered?: boolean;
}

export default function VerifyEmailPage() {
  useDocumentTitle('Verify Your Email');
  const location = useLocation();
  const { user } = useAuth();
  const { showToast } = useToast();
  const locationState = (location.state as VerifyLocationState | null) ?? null;

  const [email, setEmail] = useState(locationState?.email ?? user?.email ?? '');
  const [sending, setSending] = useState(false);
  const sendInFlightRef = useRef(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [validationError, setValidationError] = useState('');
  const [rateLimitMessage, setRateLimitMessage] = useState('');

  const {
    remainingSeconds,
    isCoolingDown,
    startCooldown,
  } = useEmailCooldown('verify_email', email);

  useEffect(() => {
    if (locationState?.justRegistered && locationState.email && remainingSeconds === 0) {
      startCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
    }
  }, [locationState?.justRegistered, locationState?.email, remainingSeconds, startCooldown]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendInFlightRef.current || sending || isCoolingDown) return;

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Please enter a valid email address');
      setRateLimitMessage('');
      setStatusMessage('');
      return;
    }

    setValidationError('');
    setRateLimitMessage('');
    setStatusMessage('');
    sendInFlightRef.current = true;
    setSending(true);
    try {
      await resendVerificationEmail(parsed.data.email);
      startCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
      setStatusMessage(
        `A fresh confirmation email was sent to ${parsed.data.email}. Open the latest link in your inbox.`
      );
      showToast('success', 'Verification email sent', 'Please check your inbox.');
    } catch (err) {
      const rateInfo = parseAuthRateLimitError(err);
      if (rateInfo.isRateLimit) {
        startCooldown(rateInfo.retryAfterSeconds ?? DEFAULT_RESEND_COOLDOWN_SECONDS);
        setRateLimitMessage(rateInfo.message);
        showToast('error', 'Email rate limit reached', rateInfo.message);
      } else {
        const msg = getFriendlyErrorMessage(err);
        setValidationError(msg);
        showToast('error', 'Could not resend email', msg);
      }
    } finally {
      sendInFlightRef.current = false;
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
          <MailCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
          Confirm your student email
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          We sent a verification link to{' '}
          {email ? <span className="font-medium text-slate-900">{email}</span> : 'your inbox'}.
          Click the link inside that email to activate your CampusTrade account, then sign in.
        </p>

        <PkceContextNotice path="/verify-email" />

        {user?.email_confirmed_at && (
          <div
            role="status"
            className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
          >
            Your email is already verified.{' '}
            <Link to="/dashboard" className="font-semibold underline">
              Continue to Dashboard
            </Link>
          </div>
        )}

        <form onSubmit={handleResend} noValidate className="mt-6 space-y-3 text-left">
          <label htmlFor="verify-email-input" className="block text-xs font-medium text-slate-700">
            Didn&apos;t receive it or link expired? Resend confirmation link:
          </label>
          <div className="flex gap-2">
            <input
              id="verify-email-input"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (validationError) setValidationError('');
                if (rateLimitMessage) setRateLimitMessage('');
              }}
              placeholder="you@university.edu.pk"
              className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || isCoolingDown}
              aria-busy={sending}
              className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              {sending
                ? 'Sending...'
                : isCoolingDown
                  ? `Resend in ${remainingSeconds}s`
                  : 'Resend'}
            </button>
          </div>

          {isCoolingDown && !rateLimitMessage && (
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Please check your inbox and spam folder first. You can request another email in{' '}
              <span className="font-semibold text-slate-700">{remainingSeconds}s</span>.
            </p>
          )}

          {statusMessage && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              {statusMessage}
            </p>
          )}

          {rateLimitMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
            >
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{rateLimitMessage}</span>
            </div>
          )}

          {validationError && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {validationError}
            </p>
          )}
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <Link to="/login" className="text-sm font-semibold text-emerald-800 hover:underline">
            Return to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
