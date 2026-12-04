import { useCallback, useEffect, useState } from 'react';

export type EmailCooldownScope = 'verify_email' | 'password_reset';

export const DEFAULT_RESEND_COOLDOWN_SECONDS = 60;
const MAX_COOLDOWN_SECONDS = 300;
const STORAGE_PREFIX = 'campustrade_email_cooldown:';

function normalizeEmailKey(email: string): string {
  const cleaned = email.trim().toLowerCase();
  return cleaned || '_default';
}

function getStorageKey(scope: EmailCooldownScope, email: string): string {
  return `${STORAGE_PREFIX}${scope}:${normalizeEmailKey(email)}`;
}

function readCooldownExpiry(scope: EmailCooldownScope, email: string): number | null {
  try {
    const raw = window.sessionStorage.getItem(getStorageKey(scope, email));
    if (!raw) return null;
    const expiresAt = Number(raw);
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      window.sessionStorage.removeItem(getStorageKey(scope, email));
      return null;
    }
    return expiresAt;
  } catch {
    return null;
  }
}

export function getEmailCooldownRemaining(scope: EmailCooldownScope, email: string): number {
  const expiresAt = readCooldownExpiry(scope, email);
  if (!expiresAt) return 0;
  const remainingMs = expiresAt - Date.now();
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / 1000);
}

export function startEmailCooldown(
  scope: EmailCooldownScope,
  email: string,
  seconds: number = DEFAULT_RESEND_COOLDOWN_SECONDS
): number {
  const clampedSeconds = Math.min(
    MAX_COOLDOWN_SECONDS,
    Math.max(1, Math.ceil(seconds))
  );
  const expiresAt = Date.now() + clampedSeconds * 1000;
  try {
    window.sessionStorage.setItem(getStorageKey(scope, email), String(expiresAt));
  } catch {
    // Ignore storage quota or private-mode restrictions; component state still tracks active cooldown.
  }
  return clampedSeconds;
}

export function clearEmailCooldown(scope: EmailCooldownScope, email: string): void {
  try {
    window.sessionStorage.removeItem(getStorageKey(scope, email));
  } catch {
    // Ignore storage restrictions.
  }
}

export function useEmailCooldown(scope: EmailCooldownScope, email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    getEmailCooldownRemaining(scope, normalizedEmail)
  );

  useEffect(() => {
    setRemainingSeconds(getEmailCooldownRemaining(scope, normalizedEmail));
  }, [scope, normalizedEmail]);

  useEffect(() => {
    if (remainingSeconds <= 0) return;

    const intervalId = window.setInterval(() => {
      const next = getEmailCooldownRemaining(scope, normalizedEmail);
      setRemainingSeconds((prev) => {
        if (next > 0) return next;
        return prev > 1 ? prev - 1 : 0;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [scope, normalizedEmail, remainingSeconds]);

  const startCooldown = useCallback(
    (seconds: number = DEFAULT_RESEND_COOLDOWN_SECONDS) => {
      const applied = startEmailCooldown(scope, normalizedEmail, seconds);
      setRemainingSeconds(applied);
      return applied;
    },
    [scope, normalizedEmail]
  );

  const clearCooldown = useCallback(() => {
    clearEmailCooldown(scope, normalizedEmail);
    setRemainingSeconds(0);
  }, [scope, normalizedEmail]);

  return {
    remainingSeconds,
    isCoolingDown: remainingSeconds > 0,
    startCooldown,
    clearCooldown,
  };
}
