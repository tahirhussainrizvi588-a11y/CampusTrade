import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { assertSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { forgotPasswordSchema } from '@/src/lib/validation';
import {
  ensureProfileForAuthenticatedUser,
  resendVerificationEmail,
  sendPasswordResetEmail,
} from '@/src/services/authService';
import {
  getPendingAuthFlow,
  parseSupabaseCallbackParams,
} from '@/src/utils/authRedirect';
import {
  DEFAULT_RESEND_COOLDOWN_SECONDS,
  useEmailCooldown,
} from '@/src/utils/emailCooldown';
import {
  getAuthErrorDetails,
  getFriendlyErrorMessage,
  parseAuthRateLimitError,
} from '@/src/utils/errors';

type CallbackStatus = 'verifying' | 'success' | 'error';

interface CallbackOutcome {
  isRecovery: boolean;
  hasActiveSession: boolean;
  verifiedEmail?: string;
}

const CALLBACK_TIMEOUT_MS = 15000;
const callbackPromises = new Map<string, Promise<CallbackOutcome>>();

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(timeoutMessage)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function executeCallbackOnce(
  callbackKey: string,
  search: string,
  hash: string
): Promise<CallbackOutcome> {
  const existing = callbackPromises.get(callbackKey);
  if (existing) {
    return existing;
  }

  const run = (async (): Promise<CallbackOutcome> => {
    assertSupabaseConfigured();
    const parsed = parseSupabaseCallbackParams(search, hash);
    const storedFlowHint = getPendingAuthFlow();
    let isRecovery =
      parsed.type === 'recovery' ||
      parsed.next === '/reset-password' ||
      (!parsed.type && !parsed.next && storedFlowHint === 'recovery');

    if (parsed.error || parsed.errorCode) {
      const rawMsg =
        parsed.errorCode === 'otp_expired'
          ? 'otp_expired'
          : parsed.errorDescription || parsed.error || 'Verification failed';
      const err = new Error(rawMsg) as Error & { code?: string; isRecovery?: boolean };
      if (parsed.errorCode) err.code = parsed.errorCode;
      err.isRecovery = isRecovery;
      throw err;
    }

    let verifiedEmail: string | undefined;
    let hasActiveSession = false;
    let authenticatedUser = null;
    let recoveryEventDetected = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        recoveryEventDetected = true;
      }
    });

    try {
      if (parsed.code) {
        const { data, error } = await withTimeout(
          supabase.auth.exchangeCodeForSession(parsed.code),
          CALLBACK_TIMEOUT_MS,
          'Verification timed out. Please try again.'
        );
        if (error) {
          const wrapped = new Error(error.message) as Error & {
            code?: string;
            status?: number;
            isRecovery?: boolean;
          };
          wrapped.code = (error as { code?: string }).code;
          wrapped.status = (error as { status?: number }).status;
          wrapped.isRecovery = isRecovery || recoveryEventDetected;
          throw wrapped;
        }
        const redirectType = (data as { redirectType?: string | null } | null)?.redirectType;
        if (redirectType === 'recovery' || recoveryEventDetected) {
          isRecovery = true;
        } else if (parsed.type !== 'recovery' && parsed.next !== '/reset-password') {
          isRecovery = false;
        }
        authenticatedUser = data.user ?? data.session?.user ?? null;
        hasActiveSession = Boolean(data.session);
        verifiedEmail = authenticatedUser?.email ?? undefined;
      } else if (parsed.tokenHash && parsed.type) {
        const { data, error } = await withTimeout(
          supabase.auth.verifyOtp({
            token_hash: parsed.tokenHash,
            type: parsed.type,
          }),
          CALLBACK_TIMEOUT_MS,
          'Verification timed out. Please try again.'
        );
        if (error) {
          const wrapped = new Error(error.message) as Error & {
            code?: string;
            status?: number;
            isRecovery?: boolean;
          };
          wrapped.code = (error as { code?: string }).code;
          wrapped.status = (error as { status?: number }).status;
          wrapped.isRecovery = isRecovery || recoveryEventDetected;
          throw wrapped;
        }
        if (recoveryEventDetected || parsed.type === 'recovery') {
          isRecovery = true;
        } else {
          isRecovery = false;
        }
        authenticatedUser = data.user ?? data.session?.user ?? null;
        hasActiveSession = Boolean(data.session);
        verifiedEmail = authenticatedUser?.email ?? undefined;
      } else if (parsed.accessToken && parsed.refreshToken) {
        const { data, error } = await withTimeout(
          supabase.auth.setSession({
            access_token: parsed.accessToken,
            refresh_token: parsed.refreshToken,
          }),
          CALLBACK_TIMEOUT_MS,
          'Verification timed out. Please try again.'
        );
        if (error) {
          const wrapped = new Error(error.message) as Error & {
            code?: string;
            status?: number;
            isRecovery?: boolean;
          };
          wrapped.code = (error as { code?: string }).code;
          wrapped.status = (error as { status?: number }).status;
          wrapped.isRecovery = isRecovery || recoveryEventDetected;
          throw wrapped;
        }
        if (recoveryEventDetected || parsed.type === 'recovery') {
          isRecovery = true;
        } else if (parsed.next !== '/reset-password') {
          isRecovery = false;
        }
        authenticatedUser = data.user ?? data.session?.user ?? null;
        hasActiveSession = Boolean(data.session);
        verifiedEmail = authenticatedUser?.email ?? undefined;
      } else {
        const { data: sessionData } = await withTimeout(
          supabase.auth.getSession(),
          CALLBACK_TIMEOUT_MS,
          'Session check timed out. Please try again.'
        );
        if (!sessionData.session) {
          const err = new Error(
            'No verification code or active session was found in this link. Please request a fresh link below.'
          ) as Error & { isRecovery?: boolean };
          err.isRecovery = isRecovery || recoveryEventDetected;
          throw err;
        }
        if (recoveryEventDetected) {
          isRecovery = true;
        }
        authenticatedUser = sessionData.session.user ?? null;
        hasActiveSession = true;
        verifiedEmail = authenticatedUser?.email ?? undefined;
      }

      if (!isRecovery && authenticatedUser) {
        await ensureProfileForAuthenticatedUser(authenticatedUser);
      }

      return { isRecovery, hasActiveSession, verifiedEmail };
    } finally {
      subscription.unsubscribe();
    }
  })();

  callbackPromises.set(callbackKey, run);
  return run;
}

export default function AuthCallbackPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isPasswordRecovery, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const initialParsed = parseSupabaseCallbackParams(location.search, location.hash);
  const initialIsRecovery =
    initialParsed.type === 'recovery' ||
    initialParsed.next === '/reset-password' ||
    isPasswordRecovery ||
    (!initialParsed.type && !initialParsed.next && getPendingAuthFlow() === 'recovery');

  useDocumentTitle(initialIsRecovery ? 'Password Recovery' : 'Email Verification');

  const [status, setStatus] = useState<CallbackStatus>('verifying');
  const [recoveryMode, setRecoveryMode] = useState<boolean>(initialIsRecovery);
  const [redirectDestination, setRedirectDestination] = useState<string>('/dashboard');
  const [errorMessage, setErrorMessage] = useState('');
  const [rawErrorText, setRawErrorText] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);
  const resendInFlightRef = useRef(false);
  const [resendSuccess, setResendSuccess] = useState('');
  const [resendError, setResendError] = useState('');
  const [resendRateLimit, setResendRateLimit] = useState('');

  const {
    remainingSeconds: resendCooldownSeconds,
    isCoolingDown: isResendCoolingDown,
    startCooldown: startResendCooldown,
  } = useEmailCooldown(recoveryMode ? 'password_reset' : 'verify_email', resendEmail);

  const isPasswordRecoveryRef = useRef(isPasswordRecovery);
  isPasswordRecoveryRef.current = isPasswordRecovery;

  const refreshProfileRef = useRef(refreshProfile);
  refreshProfileRef.current = refreshProfile;

  useEffect(() => {
    let active = true;
    let redirectTimer: number | undefined;
    const callbackKey = `${location.search}|${location.hash}`;

    executeCallbackOnce(callbackKey, location.search, location.hash)
      .then(async (outcome) => {
        if (!active) return;
        const resolvedRecovery = outcome.isRecovery || isPasswordRecoveryRef.current;
        setRecoveryMode(resolvedRecovery);

        if (!resolvedRecovery && outcome.hasActiveSession) {
          await refreshProfileRef.current().catch(() => undefined);
        }

        if (!active) return;
        setStatus('success');

        if (resolvedRecovery) {
          setRedirectDestination('/reset-password');
          showToast('success', 'Recovery verified', 'Choose your new password below.');
          redirectTimer = window.setTimeout(() => {
            if (!active) return;
            navigate('/reset-password', {
              replace: true,
              state: { recoveryVerified: true, email: outcome.verifiedEmail },
            });
          }, 400);
        } else if (outcome.hasActiveSession) {
          setRedirectDestination('/dashboard');
          showToast(
            'success',
            'Email verified',
            'Your CampusTrade student account is active!'
          );
          redirectTimer = window.setTimeout(() => {
            if (!active) return;
            navigate('/dashboard', { replace: true });
          }, 900);
        } else {
          setRedirectDestination('/login?verified=1');
          showToast(
            'success',
            'Email verified',
            'Your student account is confirmed. Please sign in.'
          );
          redirectTimer = window.setTimeout(() => {
            if (!active) return;
            navigate('/login?verified=1', {
              replace: true,
              state: {
                verified: true,
                email: outcome.verifiedEmail,
                verifiedMessage:
                  'Your email has been verified. Please sign in with your password to continue.',
              },
            });
          }, 900);
        }
      })
      .catch((err) => {
        if (!active) return;
        const errWithFlow = err as { isRecovery?: boolean };
        if (typeof errWithFlow?.isRecovery === 'boolean') {
          setRecoveryMode(errWithFlow.isRecovery);
        }
        const details = getAuthErrorDetails(err);
        const friendly = getFriendlyErrorMessage(
          err,
          'This link is invalid or has expired. Please request a new link below.'
        );
        setStatus('error');
        setErrorMessage(friendly);
        setRawErrorText(details.rawMessage !== friendly ? details.rawMessage : '');
      });

    return () => {
      active = false;
      if (redirectTimer !== undefined) {
        window.clearTimeout(redirectTimer);
      }
    };
  }, [location.search, location.hash, navigate, showToast]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resendInFlightRef.current || resending || isResendCoolingDown) return;

    const parsed = forgotPasswordSchema.safeParse({ email: resendEmail });
    if (!parsed.success) {
      setResendError(parsed.error.issues[0]?.message ?? 'Please enter a valid email address');
      setResendRateLimit('');
      setResendSuccess('');
      return;
    }

    setResendError('');
    setResendRateLimit('');
    setResendSuccess('');
    resendInFlightRef.current = true;
    setResending(true);
    try {
      if (recoveryMode) {
        await sendPasswordResetEmail(parsed.data.email);
        startResendCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
        setResendSuccess(
          `A fresh password reset link has been sent to ${parsed.data.email}. Open the newest email in this same browser.`
        );
        showToast('success', 'Reset link sent', 'Please check your inbox.');
      } else {
        await resendVerificationEmail(parsed.data.email);
        startResendCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
        setResendSuccess(
          `A fresh verification link has been sent to ${parsed.data.email}. Open the newest email in this same browser.`
        );
        showToast('success', 'Verification email sent', 'Please check your inbox.');
      }
    } catch (err) {
      const rateInfo = parseAuthRateLimitError(err);
      if (rateInfo.isRateLimit) {
        startResendCooldown(rateInfo.retryAfterSeconds ?? DEFAULT_RESEND_COOLDOWN_SECONDS);
        setResendRateLimit(rateInfo.message);
      } else {
        setResendError(getFriendlyErrorMessage(err));
      }
    } finally {
      resendInFlightRef.current = false;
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
              {recoveryMode ? 'Verifying reset link' : 'Verifying your email'}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {recoveryMode
                ? 'Setting up your secure password recovery session...'
                : 'Confirming your CampusTrade verification link...'}
            </p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
              {recoveryMode ? 'Recovery link verified' : 'Email verified'}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {recoveryMode
                ? 'Redirecting you to set a new password...'
                : redirectDestination === '/dashboard'
                  ? 'Your student account is confirmed. Redirecting to your Dashboard...'
                  : 'Your email is confirmed. Redirecting to Sign In...'}
            </p>
            <div className="mt-5">
              <Link
                to={redirectDestination}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-emerald-800 px-5 text-sm font-semibold text-white hover:bg-emerald-900"
              >
                {recoveryMode
                  ? 'Continue to Reset Password'
                  : redirectDestination === '/dashboard'
                    ? 'Continue to Dashboard'
                    : 'Continue to Sign In'}
              </Link>
            </div>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
              {recoveryMode ? 'Recovery Link Expired or Invalid' : 'Verification Link Issue'}
            </h1>
            <p role="alert" className="mt-2 text-sm leading-relaxed text-slate-600">
              {errorMessage}
            </p>
            {rawErrorText && (
              <p className="mt-2 rounded-lg bg-rose-50 px-3 py-1.5 font-mono text-xs text-rose-800">
                {rawErrorText}
              </p>
            )}

            <div className="mt-5 flex justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setRecoveryMode(false);
                  setResendError('');
                  setResendSuccess('');
                  setResendRateLimit('');
                }}
                className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                  !recoveryMode
                    ? 'bg-emerald-800 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-stone-50'
                }`}
              >
                Email Verification
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecoveryMode(true);
                  setResendError('');
                  setResendSuccess('');
                  setResendRateLimit('');
                }}
                className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                  recoveryMode
                    ? 'bg-emerald-800 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-stone-50'
                }`}
              >
                Password Reset
              </button>
            </div>

            <form onSubmit={handleResend} noValidate className="mt-4 space-y-3 text-left">
              <label
                htmlFor="callback-resend-email"
                className="block text-xs font-medium text-slate-700"
              >
                {recoveryMode
                  ? 'Request a new password reset link in this browser:'
                  : 'Resend confirmation email from this browser:'}
              </label>
              <div className="flex gap-2">
                <input
                  id="callback-resend-email"
                  type="email"
                  required
                  value={resendEmail}
                  onChange={(e) => {
                    setResendEmail(e.target.value);
                    if (resendError) setResendError('');
                    if (resendRateLimit) setResendRateLimit('');
                  }}
                  placeholder="you@university.edu.pk"
                  className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={resending || isResendCoolingDown}
                  aria-busy={resending}
                  className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {resending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  {resending
                    ? 'Sending...'
                    : isResendCoolingDown
                      ? `Wait ${resendCooldownSeconds}s`
                      : recoveryMode
                        ? 'Send Reset Link'
                        : 'Resend'}
                </button>
              </div>
              {resendSuccess && (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  {resendSuccess}
                </p>
              )}
              {resendRateLimit && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
                >
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>{resendRateLimit}</span>
                </div>
              )}
              {resendError && (
                <p
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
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
              {recoveryMode ? (
                <Link
                  to="/forgot-password"
                  className="font-medium text-slate-600 hover:text-slate-900"
                >
                  Forgot password page
                </Link>
              ) : (
                <Link to="/signup" className="font-medium text-slate-600 hover:text-slate-900">
                  Register again
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
