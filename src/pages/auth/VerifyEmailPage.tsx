import React, { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { forgotPasswordSchema } from '@/src/lib/validation';
import { resendVerificationEmail } from '@/src/services/authService';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

export default function VerifyEmailPage() {
  useDocumentTitle('Verify Your Email');
  const location = useLocation();
  const { user } = useAuth();
  const { showToast } = useToast();
  const stateEmail = (location.state as { email?: string } | null)?.email;
  const [email, setEmail] = useState(stateEmail ?? user?.email ?? '');
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Please enter a valid email address');
      setStatusMessage('');
      return;
    }

    setErrorMessage('');
    setStatusMessage('');
    setSending(true);
    try {
      await resendVerificationEmail(parsed.data.email);
      setStatusMessage(
        `A fresh confirmation email was sent to ${parsed.data.email}. Open the latest link in your inbox.`
      );
      showToast('success', 'Verification email sent', 'Please check your inbox.');
    } catch (err) {
      const msg = getFriendlyErrorMessage(err);
      setErrorMessage(msg);
      showToast('error', 'Could not resend email', msg);
    } finally {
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

        <form onSubmit={handleResend} className="mt-6 space-y-3 text-left">
          <label htmlFor="verify-email-input" className="block text-xs font-medium text-slate-700">
            Didn&apos;t receive it or link expired? Resend confirmation link:
          </label>
          <div className="flex gap-2">
            <input
              id="verify-email-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu.pk"
              className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending}
              className="h-10 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 whitespace-nowrap"
            >
              {sending ? 'Sending...' : 'Resend'}
            </button>
          </div>

          {statusMessage && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              {statusMessage}
            </p>
          )}

          {errorMessage && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {errorMessage}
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
