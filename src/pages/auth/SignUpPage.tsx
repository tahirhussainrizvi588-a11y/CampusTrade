import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Info, Loader2, MailCheck, RefreshCw } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { PkceContextNotice } from '@/src/components/auth/PkceContextNotice';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { isSupabaseConfigured, supabaseConnectionInfo } from '@/src/lib/supabase';
import { forgotPasswordSchema, signUpSchema } from '@/src/lib/validation';
import { resendVerificationEmail, signUpWithEmail } from '@/src/services/authService';
import { fetchUniversities } from '@/src/services/catalogService';
import type { University } from '@/src/types/database';
import {
  DEFAULT_RESEND_COOLDOWN_SECONDS,
  startEmailCooldown,
  useEmailCooldown,
} from '@/src/utils/emailCooldown';
import {
  getAuthErrorDetails,
  getFriendlyErrorMessage,
  parseAuthEmailDeliveryError,
  parseAuthRateLimitError,
} from '@/src/utils/errors';

interface RateLimitNoticeState {
  kind: 'security_cooldown' | 'provider_quota';
  rawMessage: string;
  code: string;
  status: number | null;
  message: string;
  hadWaitTimer: boolean;
}

interface RegistrationErrorState {
  friendlyMessage: string;
  rawMessage: string;
  code: string;
  isDeliveryError?: boolean;
  email?: string;
}

export default function SignUpPage() {
  useDocumentTitle('Create Student Account');
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [universities, setUniversities] = useState<University[]>([]);
  const [loadingUnis, setLoadingUnis] = useState(true);
  const [uniError, setUniError] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [department, setDepartment] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');

  const [registrationError, setRegistrationError] = useState<RegistrationErrorState | null>(null);
  const [rateLimitNotice, setRateLimitNotice] = useState<RateLimitNoticeState | null>(null);
  const [signupWaitSeconds, setSignupWaitSeconds] = useState(0);
  const [existingAccountEmail, setExistingAccountEmail] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);

  const [resending, setResending] = useState(false);
  const resendInFlightRef = useRef(false);
  const [resendSuccess, setResendSuccess] = useState('');
  const [resendError, setResendError] = useState('');

  const {
    remainingSeconds: resendCooldownSeconds,
    isCoolingDown: isResendCoolingDown,
    startCooldown: startResendCooldown,
  } = useEmailCooldown('verify_email', existingAccountEmail ?? '');

  useEffect(() => {
    if (signupWaitSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setSignupWaitSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [signupWaitSeconds]);

  const loadUniversities = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setUniversities([]);
      setLoadingUnis(false);
      setUniError(
        supabaseConnectionInfo.reason ??
          'Supabase connection is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'
      );
      return;
    }

    setLoadingUnis(true);
    setUniError('');
    try {
      const list = await fetchUniversities();
      setUniversities(list);
      setUniversityId((current) =>
        current && list.some((uni) => uni.id === current) ? current : ''
      );
    } catch (err) {
      setUniversities([]);
      setUniError(
        getFriendlyErrorMessage(err, 'Unable to load universities. Please try again.')
      );
    } finally {
      setLoadingUnis(false);
    }
  }, []);

  useEffect(() => {
    loadUniversities();
  }, [loadUniversities]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitInFlightRef.current || submitting) return;

    setResendSuccess('');
    setResendError('');

    if (!isSupabaseConfigured) {
      setRateLimitNotice(null);
      setExistingAccountEmail(null);
      setRegistrationError({
        friendlyMessage:
          supabaseConnectionInfo.reason ??
          'Supabase is not configured. Please check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
        rawMessage: '',
        code: '',
      });
      return;
    }

    if (loadingUnis) {
      setRateLimitNotice(null);
      setExistingAccountEmail(null);
      setRegistrationError({
        friendlyMessage: 'Universities are still loading. Please wait a moment and try again.',
        rawMessage: '',
        code: '',
      });
      return;
    }

    if (uniError || universities.length === 0) {
      setRateLimitNotice(null);
      setExistingAccountEmail(null);
      setRegistrationError({
        friendlyMessage:
          'Active universities must be loaded from Supabase first. Click Retry next to University.',
        rawMessage: '',
        code: '',
      });
      return;
    }

    const parsed = signUpSchema.safeParse({
      fullName,
      email,
      password,
      universityId,
      department,
      registrationNumber,
    });

    if (!parsed.success) {
      setRateLimitNotice(null);
      setExistingAccountEmail(null);
      setRegistrationError({
        friendlyMessage: parsed.error.issues[0]?.message ?? 'Please check all required fields',
        rawMessage: '',
        code: '',
      });
      return;
    }

    setRegistrationError(null);
    setRateLimitNotice(null);
    setSignupWaitSeconds(0);
    setExistingAccountEmail(null);

    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      const outcome = await signUpWithEmail(parsed.data);

      if (outcome.status === 'signed_in') {
        await refreshProfile();
        showToast('success', 'Account created', 'Welcome to CampusTrade!');
        navigate('/dashboard');
        return;
      }

      if (outcome.status === 'existing_account') {
        setExistingAccountEmail(outcome.email);
        return;
      }

      startEmailCooldown('verify_email', outcome.email, DEFAULT_RESEND_COOLDOWN_SECONDS);
      showToast(
        'success',
        'Check your inbox',
        'Please confirm your email address to activate your account.'
      );
      navigate('/verify-email', {
        state: { email: outcome.email, justRegistered: true },
      });
    } catch (err) {
      const rateInfo = parseAuthRateLimitError(err);
      if (rateInfo.isRateLimit) {
        const waitSeconds = rateInfo.retryAfterSeconds ?? 0;
        setSignupWaitSeconds(waitSeconds);
        setRateLimitNotice({
          kind: rateInfo.kind ?? 'provider_quota',
          rawMessage: rateInfo.rawMessage,
          code: rateInfo.code,
          status: rateInfo.status,
          message: rateInfo.message,
          hadWaitTimer: waitSeconds > 0,
        });
      } else {
        const deliveryInfo = parseAuthEmailDeliveryError(err);
        if (deliveryInfo.isDeliveryError) {
          setRegistrationError({
            friendlyMessage: deliveryInfo.message,
            rawMessage: deliveryInfo.rawMessage,
            code: deliveryInfo.code,
            isDeliveryError: true,
            email: parsed.data.email,
          });
        } else {
          const details = getAuthErrorDetails(err);
          const friendly = getFriendlyErrorMessage(err);
          setRegistrationError({
            friendlyMessage: friendly,
            rawMessage: details.rawMessage !== friendly ? details.rawMessage : '',
            code: details.code,
          });
        }
      }
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSafeResendForExistingAccount = async () => {
    if (!existingAccountEmail || resendInFlightRef.current || resending || isResendCoolingDown) {
      return;
    }

    const parsedEmail = forgotPasswordSchema.safeParse({ email: existingAccountEmail });
    if (!parsedEmail.success) {
      setResendError(parsedEmail.error.issues[0]?.message ?? 'Please enter a valid email address.');
      return;
    }

    setResendError('');
    setResendSuccess('');
    resendInFlightRef.current = true;
    setResending(true);

    try {
      await resendVerificationEmail(parsedEmail.data.email);
      startResendCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
      setResendSuccess(
        `Verification email sent to ${parsedEmail.data.email}. Check your inbox and spam folder for the newest confirmation link.`
      );
      showToast('success', 'Verification email sent', 'Please check your inbox.');
    } catch (err) {
      const rateInfo = parseAuthRateLimitError(err);
      if (rateInfo.isRateLimit) {
        startResendCooldown(rateInfo.retryAfterSeconds ?? DEFAULT_RESEND_COOLDOWN_SECONDS);
        setResendError(rateInfo.message);
      } else {
        const details = getAuthErrorDetails(err);
        setResendError(details.rawMessage || getFriendlyErrorMessage(err));
      }
    } finally {
      resendInFlightRef.current = false;
      setResending(false);
    }
  };

  const hasUniversities = universities.length > 0;
  const selectDisabled = loadingUnis || Boolean(uniError) || !hasUniversities;

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Create your student account
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Join verified students trading textbooks, electronics, and dorm essentials on campus.
        </p>

        <PkceContextNotice path="/signup" />

        {!isSupabaseConfigured && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900"
          >
            <p className="font-semibold">Supabase connection error</p>
            <p className="mt-1">{supabaseConnectionInfo.reason}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="signup-name" className="block text-sm font-medium text-slate-800">
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Ayesha Khan"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-sm font-medium text-slate-800">
              Email Address
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (existingAccountEmail) setExistingAccountEmail(null);
                if (rateLimitNotice) setRateLimitNotice(null);
                if (resendSuccess) setResendSuccess('');
                if (resendError) setResendError('');
              }}
              placeholder="name@university.edu.pk"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-sm font-medium text-slate-800">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="signup-university" className="block text-sm font-medium text-slate-800">
                University
              </label>
              {!loadingUnis && (uniError || !hasUniversities) && (
                <button
                  type="button"
                  onClick={loadUniversities}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Retry
                </button>
              )}
            </div>
            <select
              id="signup-university"
              required
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              disabled={selectDisabled}
              aria-busy={loadingUnis}
              aria-describedby={uniError || (!loadingUnis && !hasUniversities) ? 'signup-university-status' : undefined}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-emerald-800 focus:outline-none"
            >
              <option value="">
                {loadingUnis
                  ? 'Loading universities...'
                  : uniError
                    ? 'Unable to load universities'
                    : !hasUniversities
                      ? 'No active universities found'
                      : 'Select your university'}
              </option>
              {universities.map((uni) => (
                <option key={uni.id} value={uni.id}>
                  {uni.name} ({uni.short_name})
                </option>
              ))}
            </select>

            {loadingUnis && (
              <p className="mt-1.5 text-xs text-slate-500">
                Loading active universities from CampusTrade...
              </p>
            )}

            {!loadingUnis && uniError && (
              <div
                id="signup-university-status"
                role="alert"
                className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                {uniError}
              </div>
            )}

            {!loadingUnis && !uniError && !hasUniversities && (
              <div
                id="signup-university-status"
                role="status"
                className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                No active universities are currently available in the database. Run{' '}
                <code className="font-mono">supabase/campustrade_complete_setup.sql</code> in the
                Supabase SQL Editor and click Retry.
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="signup-department" className="block text-sm font-medium text-slate-800">
                Department
              </label>
              <input
                id="signup-department"
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Computer Science"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="signup-reg" className="block text-sm font-medium text-slate-800">
                Registration Number
              </label>
              <input
                id="signup-reg"
                type="text"
                required
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                placeholder="e.g. 2023-CS-142"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
              />
            </div>
          </div>

          {registrationError && (
            <div
              role="alert"
              className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              <p className="font-medium">{registrationError.friendlyMessage}</p>
              {(registrationError.rawMessage || registrationError.code) && (
                <p className="rounded bg-rose-100/80 px-2 py-1 font-mono text-[11px] text-rose-900">
                  Supabase error{registrationError.code ? ` (${registrationError.code})` : ''}:{' '}
                  {registrationError.rawMessage || registrationError.friendlyMessage}
                </p>
              )}
              {registrationError.isDeliveryError && registrationError.email && (
                <p className="pt-0.5 text-rose-900">
                  If your account was created before the email failed to send, you can retry
                  confirmation safely on the{' '}
                  <Link
                    to="/verify-email"
                    state={{ email: registrationError.email }}
                    className="font-semibold underline"
                  >
                    Resend Verification Email
                  </Link>{' '}
                  page after fixing SMTP settings.
                </p>
              )}
            </div>
          )}

          {rateLimitNotice && (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950"
            >
              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">
                      Account was not created — Supabase email limit reached
                    </p>
                    {rateLimitNotice.hadWaitTimer && (
                      <span className="rounded bg-amber-200/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-950">
                        {signupWaitSeconds > 0
                          ? `Wait ${signupWaitSeconds}s`
                          : 'Wait finished — try again'}
                      </span>
                    )}
                  </div>
                  <p className="leading-relaxed text-amber-900">{rateLimitNotice.message}</p>
                  {rateLimitNotice.rawMessage && (
                    <p className="rounded bg-amber-100/80 px-2 py-1 font-mono text-[11px] text-amber-950">
                      Supabase response
                      {rateLimitNotice.status ? ` (HTTP ${rateLimitNotice.status})` : ''}
                      {rateLimitNotice.code ? ` [${rateLimitNotice.code}]` : ''}:{' '}
                      {rateLimitNotice.rawMessage}
                    </p>
                  )}
                  <p className="leading-relaxed text-amber-900">
                    {rateLimitNotice.kind === 'provider_quota'
                      ? 'Because Supabase could not send the confirmation email, no account or profile was saved. Wait for the hourly limit to reset or configure Custom SMTP in Supabase Authentication → SMTP Settings.'
                      : signupWaitSeconds > 0
                        ? `You can submit registration again in ${signupWaitSeconds} second${signupWaitSeconds === 1 ? '' : 's'}.`
                        : 'Wait period finished. You can submit registration again now.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {existingAccountEmail && (
            <div
              role="alert"
              className="space-y-2.5 rounded-xl border border-slate-200 bg-stone-50 p-3.5 text-xs text-slate-800"
            >
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">
                    An account for {existingAccountEmail} already exists
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-600">
                    No duplicate account was created. If you already verified your email, sign in
                    below. If your existing account is still unverified, you can resend the
                    verification link.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={handleSafeResendForExistingAccount}
                  disabled={resending || isResendCoolingDown}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {resending
                    ? 'Sending...'
                    : isResendCoolingDown
                      ? `Resend in ${resendCooldownSeconds}s`
                      : 'Resend Verification Email'}
                </button>
                <Link
                  to="/login"
                  state={{ email: existingAccountEmail }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Sign In
                </Link>
                <Link
                  to="/forgot-password"
                  state={{ email: existingAccountEmail }}
                  className="text-xs font-medium text-emerald-800 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            </div>
          )}

          {resendSuccess && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900"
            >
              {resendSuccess}
            </div>
          )}

          {resendError && (
            <div
              role="alert"
              className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
            >
              {resendError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <div className="mt-6 space-y-2 text-center text-sm text-slate-600">
          <p>
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-emerald-800 hover:underline">
              Sign in
            </Link>
          </p>
          <p className="text-xs text-slate-500">
            Already created an unverified account earlier?{' '}
            <Link
              to="/verify-email"
              state={email.trim() ? { email: email.trim() } : undefined}
              className="font-medium text-emerald-800 hover:underline"
            >
              Resend verification email
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
