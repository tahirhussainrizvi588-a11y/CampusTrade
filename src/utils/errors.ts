export interface AuthRateLimitInfo {
  isRateLimit: boolean;
  kind: 'security_cooldown' | 'provider_quota' | null;
  retryAfterSeconds: number | null;
  rawMessage: string;
  code: string;
  status: number | null;
  message: string;
}

export function getAuthErrorDetails(error: unknown): {
  rawMessage: string;
  code: string;
  status: number | null;
} {
  if (!error) return { rawMessage: '', code: '', status: null };
  if (typeof error === 'string') return { rawMessage: error.trim(), code: '', status: null };
  const errObj = error as { message?: string; code?: string; status?: number };
  return {
    rawMessage: (errObj.message ?? '').trim(),
    code: (errObj.code ?? '').trim(),
    status: typeof errObj.status === 'number' ? errObj.status : null,
  };
}

export function parseAuthRateLimitError(error: unknown): AuthRateLimitInfo {
  if (!error || typeof error !== 'object') {
    return {
      isRateLimit: false,
      kind: null,
      retryAfterSeconds: null,
      rawMessage: '',
      code: '',
      status: null,
      message: '',
    };
  }

  const { rawMessage, code, status } = getAuthErrorDetails(error);
  const lowerCode = code.toLowerCase();
  const lower = rawMessage.toLowerCase();

  const isSecurityCooldown =
    lower.includes('for security purposes') ||
    lower.includes('only request this after');
  const isRateLimit =
    status === 429 ||
    lowerCode === 'over_email_send_rate_limit' ||
    lowerCode === 'over_request_rate_limit' ||
    isSecurityCooldown ||
    lower.includes('email rate limit') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests');

  if (!isRateLimit) {
    return {
      isRateLimit: false,
      kind: null,
      retryAfterSeconds: null,
      rawMessage,
      code,
      status,
      message: '',
    };
  }

  const secondsMatch =
    rawMessage.match(/after\s+(\d+)\s*seconds?/i) ||
    rawMessage.match(/in\s+(\d+)\s*seconds?/i);
  const parsedSeconds = secondsMatch ? Number(secondsMatch[1]) : null;
  const retryAfterSeconds =
    parsedSeconds !== null && Number.isFinite(parsedSeconds) && parsedSeconds > 0
      ? parsedSeconds
      : null;

  if (isSecurityCooldown || retryAfterSeconds !== null) {
    const waitText =
      retryAfterSeconds !== null
        ? `${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'}`
        : 'about 60 seconds';
    return {
      isRateLimit: true,
      kind: 'security_cooldown',
      retryAfterSeconds: retryAfterSeconds ?? 60,
      rawMessage,
      code,
      status,
      message: `Supabase blocked this email request for ${waitText} (${rawMessage || 'rate limited'}).`,
    };
  }

  return {
    isRateLimit: true,
    kind: 'provider_quota',
    retryAfterSeconds: null,
    rawMessage,
    code,
    status,
    message:
      `Supabase rejected this request due to its project email limit (${rawMessage || 'Email rate limit exceeded'}). Its default built-in mailer allows only 2 emails per hour without Custom SMTP.`,
  };
}

export function isAlreadyExistsAuthError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { message?: string; code?: string };
  const code = (errObj.code ?? '').toLowerCase();
  const lower = (errObj.message ?? '').toLowerCase();
  return (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    lower.includes('user already registered') ||
    lower.includes('already exists') ||
    lower.includes('already been registered')
  );
}

export interface AuthEmailDeliveryInfo {
  isDeliveryError: boolean;
  isUnverifiedDomain: boolean;
  rawMessage: string;
  code: string;
  status: number | null;
  message: string;
}

export function parseAuthEmailDeliveryError(error: unknown): AuthEmailDeliveryInfo {
  if (!error || typeof error !== 'object') {
    return {
      isDeliveryError: false,
      isUnverifiedDomain: false,
      rawMessage: '',
      code: '',
      status: null,
      message: '',
    };
  }

  const { rawMessage, code, status } = getAuthErrorDetails(error);
  const lower = rawMessage.toLowerCase();

  const isUnverifiedDomain =
    lower.includes('domain is not verified') ||
    lower.includes('not verified') ||
    lower.includes('testing emails to your own email') ||
    lower.includes('sender') ||
    lower.includes('550');

  const isDeliveryError =
    isUnverifiedDomain ||
    lower.includes('error sending confirmation email') ||
    lower.includes('error sending recovery email') ||
    lower.includes('error sending email') ||
    lower.includes('smtp') ||
    lower.includes('unexpected_failure');

  if (!isDeliveryError) {
    return {
      isDeliveryError: false,
      isUnverifiedDomain: false,
      rawMessage,
      code,
      status,
      message: '',
    };
  }

  if (isUnverifiedDomain) {
    return {
      isDeliveryError: true,
      isUnverifiedDomain: true,
      rawMessage,
      code,
      status,
      message:
        'Supabase could not send the verification email because the SMTP sender or domain is not verified. In Resend, verify your sending domain (and avoid using onboarding@resend.dev for other recipients), then confirm your Supabase Auth SMTP settings.',
    };
  }

  return {
    isDeliveryError: true,
    isUnverifiedDomain: false,
    rawMessage,
    code,
    status,
    message:
      'Supabase created or checked the request, but its email/SMTP provider failed to send the confirmation email. Check Supabase Authentication → SMTP Settings (and Resend sender domain verification if using Resend).',
  };
}

export function getFriendlyErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (!error) return fallback;

  if (typeof error === 'string') return error;

  const rateLimit = parseAuthRateLimitError(error);
  if (rateLimit.isRateLimit) {
    return rateLimit.message;
  }

  const deliveryError = parseAuthEmailDeliveryError(error);
  if (deliveryError.isDeliveryError) {
    return deliveryError.message;
  }

  const errObj = error as { message?: string; code?: string; status?: number };
  const message = errObj.message ?? '';
  const code = errObj.code ?? '';
  const lower = message.toLowerCase();

  if (message.includes('Supabase is not configured')) {
    return message;
  }
  if (message.includes('Invalid login credentials')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (message.includes('Email not confirmed')) {
    return 'Please verify your email address using the link sent to your inbox before signing in.';
  }
  if (isAlreadyExistsAuthError(error)) {
    return 'An account with this email already exists. Please sign in, reset your password, or resend the verification email if you have not confirmed it yet.';
  }
  if (
    code === 'same_password' ||
    lower.includes('different from the old password')
  ) {
    return 'Please choose a new password that is different from your current password.';
  }
  if (
    code === 'flow_state_not_found' ||
    code === 'pkce_code_verifier_not_found' ||
    lower.includes('code verifier') ||
    lower.includes('flow state')
  ) {
    return 'PKCE code verifier not found in this browser. For security, Supabase requires opening the email link in the same browser profile (on rizvicampustrade.ai.studio, outside private/incognito clearing) where you originally requested it. Request a fresh link below from this browser and open the newest email here.';
  }
  if (
    code === 'otp_expired' ||
    message.includes('otp_expired') ||
    lower.includes('expired') ||
    lower.includes('invalid or has expired')
  ) {
    return 'This link has expired or has already been used. Request a fresh link below to continue.';
  }
  if (
    code === 'access_denied' ||
    lower.includes('access_denied')
  ) {
    return 'This verification link is no longer valid. Please request a fresh link below.';
  }
  if (lower.includes('auth session missing')) {
    return 'Your reset or verification session has expired. Please request a fresh link.';
  }
  if (lower.includes('timed out') || lower.includes('timeout')) {
    return 'The request timed out. Please check your internet connection and try again.';
  }
  if (code === '23505') {
    if (message.includes('purchase_requests')) {
      return 'You already have an active pending request for this item.';
    }
    if (message.includes('reviews')) {
      return 'You have already reviewed this transaction.';
    }
    if (message.includes('wishlist')) {
      return 'This item is already in your wishlist.';
    }
    return 'This record already exists.';
  }
  if (code === '42501' || message.includes('row-level security')) {
    return 'You do not have permission to perform this action.';
  }
  if (message.includes('Payload too large') || message.includes('exceeded the maximum allowed size')) {
    return 'The uploaded image is too large. Maximum allowed size is 5 MB.';
  }
  if (message) return message;
  return fallback;
}
