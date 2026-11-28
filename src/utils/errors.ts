export function getFriendlyErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;

  if (typeof error === 'string') return error;

  const errObj = error as { message?: string; code?: string; status?: number };
  const message = errObj.message ?? '';
  const code = errObj.code ?? '';

  if (message.includes('Supabase is not configured')) {
    return message;
  }
  if (message.includes('Invalid login credentials')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (message.includes('Email not confirmed')) {
    return 'Please verify your email address using the link sent to your inbox before signing in.';
  }
  if (
    message.includes('User already registered') ||
    message.includes('already exists')
  ) {
    return 'An account with this email already exists. Please sign in or reset your password.';
  }
  if (
    code === 'otp_expired' ||
    message.includes('otp_expired') ||
    message.toLowerCase().includes('expired') ||
    message.toLowerCase().includes('invalid or has expired')
  ) {
    return 'This verification link has expired or has already been used. Request a fresh confirmation email below, or try signing in if your account is already verified.';
  }
  if (
    code === 'over_email_send_rate_limit' ||
    message.toLowerCase().includes('rate limit') ||
    message.toLowerCase().includes('for security purposes')
  ) {
    return 'Please wait a moment before requesting another confirmation email.';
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
