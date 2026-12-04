import type { EmailOtpType } from '@supabase/supabase-js';
import { safeInternalPath } from '@/src/utils/format';

export const PUBLISHED_APP_ORIGIN = 'https://rizvicampustrade.ai.studio';
const PENDING_AUTH_FLOW_KEY = 'campustrade_pending_auth_flow';

export type PendingAuthFlow = 'signup' | 'recovery';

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

/**
 * Sanitizes configured origin values and removes accidental duplicate protocols
 * such as "https://https://rizvicampustrade.ai.studio" or trailing slashes/paths.
 */
export function normalizeAppOrigin(rawValue: string | null | undefined): string | null {
  if (!rawValue) return null;
  let cleaned = rawValue.trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (!cleaned) return null;

  // Detect preferred protocol from the first scheme, then strip any repeated protocols.
  const firstProtocolMatch = cleaned.match(/^(https?:)\/\//i);
  const protocol = firstProtocolMatch ? firstProtocolMatch[1].toLowerCase() : 'https:';
  cleaned = cleaned.replace(/^(?:https?:\/\/)+/i, '');
  if (!cleaned || cleaned.includes('YOUR_')) return null;

  try {
    const parsed = new URL(`${protocol}//${cleaned}`);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function getAppOrigin(): string {
  const configured = normalizeAppOrigin(import.meta.env?.VITE_APP_URL);
  if (configured) {
    return configured;
  }

  if (typeof window !== 'undefined' && window.location) {
    const hostname = window.location.hostname.toLowerCase();
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return window.location.origin.replace(/\/+$/, '');
    }
  }

  return PUBLISHED_APP_ORIGIN;
}

export function getAuthCallbackUrl(nextPath?: string): string {
  const base = `${getAppOrigin()}/auth/callback`;
  if (!nextPath) return base;
  const safeNext = safeInternalPath(nextPath, '/');
  return `${base}?next=${encodeURIComponent(safeNext)}`;
}

export function getPkceContextDiagnostics(): {
  isEmbeddedIframe: boolean;
  isPreviewOriginMismatch: boolean;
  targetOrigin: string;
  currentOrigin: string;
} {
  const targetOrigin = getAppOrigin();
  if (typeof window === 'undefined') {
    return {
      isEmbeddedIframe: false,
      isPreviewOriginMismatch: false,
      targetOrigin,
      currentOrigin: targetOrigin,
    };
  }

  const currentOrigin = window.location.origin.replace(/\/+$/, '');
  let isEmbeddedIframe = false;
  try {
    isEmbeddedIframe = window.self !== window.top;
  } catch {
    isEmbeddedIframe = true;
  }

  const hostname = window.location.hostname.toLowerCase();
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  const isPreviewOriginMismatch = !isLocal && currentOrigin !== targetOrigin;

  return {
    isEmbeddedIframe,
    isPreviewOriginMismatch,
    targetOrigin,
    currentOrigin,
  };
}

export function setPendingAuthFlow(flow: PendingAuthFlow): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PENDING_AUTH_FLOW_KEY, flow);
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function getPendingAuthFlow(): PendingAuthFlow | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const value = window.localStorage.getItem(PENDING_AUTH_FLOW_KEY);
      if (value === 'signup' || value === 'recovery') return value;
    }
  } catch {
    // Ignore storage restrictions
  }
  return null;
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
      (parsed.tokenHash && parsed.type) ||
      (parsed.accessToken && parsed.refreshToken) ||
      parsed.error ||
      parsed.errorCode
  );
}

export function buildAuthCallbackRedirectTarget(
  pathname: string,
  search: string,
  hash: string
): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  if (pathname === '/reset-password' && !params.has('next')) {
    params.set('next', '/reset-password');
  }
  const qs = params.toString();
  return `/auth/callback${qs ? `?${qs}` : ''}${hash || ''}`;
}
