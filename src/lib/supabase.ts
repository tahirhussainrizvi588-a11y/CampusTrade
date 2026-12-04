import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanEnvValue(value: string | undefined): string {
  if (!value) return '';
  return value.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

function validateSupabaseUrl(rawUrl: string): { valid: boolean; host: string | null; reason: string | null } {
  if (!rawUrl || rawUrl.includes('YOUR_PROJECT_ID') || rawUrl.includes('placeholder.supabase.co')) {
    return {
      valid: false,
      host: null,
      reason: 'VITE_SUPABASE_URL is missing or still uses a placeholder value.',
    };
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        host: null,
        reason: 'VITE_SUPABASE_URL must start with https:// or http://.',
      };
    }
    return { valid: true, host: parsed.host, reason: null };
  } catch {
    return {
      valid: false,
      host: null,
      reason: 'VITE_SUPABASE_URL is not a valid URL.',
    };
  }
}

const supabaseUrl = cleanEnvValue(import.meta.env.VITE_SUPABASE_URL);
const supabasePublishableKey =
  cleanEnvValue(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) ||
  cleanEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

const urlCheck = validateSupabaseUrl(supabaseUrl);
const hasValidKey = Boolean(
  supabasePublishableKey &&
    !supabasePublishableKey.includes('YOUR_SUPABASE_PUBLISHABLE_KEY') &&
    !supabasePublishableKey.includes('YOUR_SUPABASE_ANON_KEY') &&
    !supabasePublishableKey.includes('placeholder-publishable-key')
);

export const isSupabaseConfigured = Boolean(urlCheck.valid && hasValidKey);

export const supabaseConnectionInfo = {
  configured: isSupabaseConfigured,
  host: urlCheck.host,
  reason: !urlCheck.valid
    ? urlCheck.reason
    : !hasValidKey
      ? 'VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) is missing or still uses a placeholder value.'
      : null,
};

const resolvedUrl = isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co';
const resolvedKey = isSupabaseConfigured ? supabasePublishableKey : 'placeholder-publishable-key';

const globalForSupabase = globalThis as typeof globalThis & {
  __campustradeSupabase?: SupabaseClient;
  __campustradeSupabaseConfigKey?: string;
};

const configKey = `${resolvedUrl}::${resolvedKey}`;
const browserStorage =
  typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
    ? window.localStorage
    : undefined;

if (
  !globalForSupabase.__campustradeSupabase ||
  globalForSupabase.__campustradeSupabaseConfigKey !== configKey
) {
  globalForSupabase.__campustradeSupabase = createClient(resolvedUrl, resolvedKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storage: browserStorage,
    },
  });
  globalForSupabase.__campustradeSupabaseConfigKey = configKey;
}

export const supabase: SupabaseClient = globalForSupabase.__campustradeSupabase;

export function assertSupabaseConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      `Supabase is not configured. ${supabaseConnectionInfo.reason ?? 'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'}`
    );
  }
}
