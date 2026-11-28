import type { EmailOtpType } from '@supabase/supabase-js';
import { safeInternalPath } from '@/src/utils/format';

export interface ParsedAuthCallback {
  code: string | null;
  tokenHash: string | null;
  type: EmailOtpType | null;
  accessToken: string | null;
  refreshToken: string | null;
  next: string | null;
  error: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

const VALID_OTP_TYPES = new Set<string>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

export function getAppOrigin(): string {
  const configured = import.meta.env?.VITE_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  return window.location.origin.replace(/\/+$/, '');
}

export function getAuthCallbackUrl(nextPath?: string): string {
  const base = `${getAppOrigin()}/auth/callback`;
  if (!nextPath) return base;
  const safeNext = safeInternalPath(nextPath, '/');
  return `${base}?next=${encodeURIComponent(safeNext)}`;
}

export function parseSupabaseCallbackParams(search: string, hash: string): ParsedAuthCallback {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);

  const getParam = (key: string): string | null => {
    const val = query.get(key) ?? hashParams.get(key);
    return val ? val.trim() : null;
  };

  const rawType = getParam('type');
  const type = rawType && VALID_OTP_TYPES.has(rawType) ? (rawType as EmailOtpType) : null;

  const rawNext = getParam('next');
  const next = rawNext ? safeInternalPath(rawNext, '/login') : null;

  return {
    code: getParam('code'),
    tokenHash: getParam('token_hash'),
    type,
    accessToken: getParam('access_token'),
    refreshToken: getParam('refresh_token'),
    next,
    error: getParam('error'),
    errorCode: getParam('error_code'),
    errorDescription: getParam('error_description'),
  };
}

export function hasSupabaseCallbackParams(search: string, hash: string): boolean {
  const parsed = parseSupabaseCallbackParams(search, hash);
  return Boolean(
    parsed.code ||
      parsed.tokenHash ||
      parsed.accessToken ||
      parsed.error ||
      parsed.errorCode
  );
}
