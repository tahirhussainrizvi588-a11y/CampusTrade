import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { fetchProfileById, signOutUser } from '@/src/services/authService';
import type { Profile } from '@/src/types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  isVerified: boolean;
  isSuspended: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_INIT_TIMEOUT_MS = 6000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);

  const inFlightProfileRef = useRef<{ uid: string; promise: Promise<Profile | null> } | null>(null);

  const loadProfile = useCallback(async (uid: string | undefined, force = false) => {
    if (!uid || !isSupabaseConfigured) {
      setProfile(null);
      return;
    }

    try {
      let profilePromise: Promise<Profile | null>;
      if (!force && inFlightProfileRef.current?.uid === uid) {
        profilePromise = inFlightProfileRef.current.promise;
      } else {
        profilePromise = fetchProfileById(uid).finally(() => {
          if (inFlightProfileRef.current?.uid === uid) {
            inFlightProfileRef.current = null;
          }
        });
        inFlightProfileRef.current = { uid, promise: profilePromise };
      }

      const prof = await Promise.race<Profile | null>([
        profilePromise,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 5000)),
      ]);
      if (prof !== null) {
        setProfile(prof);
      }
    } catch {
      setProfile(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      await loadProfile(user.id, true);
    }
  }, [user?.id, loadProfile]);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    let initialResolved = false;

    const finishLoading = () => {
      initialResolved = true;
      if (mounted) setLoading(false);
    };

    const timeoutId = window.setTimeout(() => {
      if (!initialResolved) {
        finishLoading();
      }
    }, AUTH_INIT_TIMEOUT_MS);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user?.id) {
        loadProfile(nextSession.user.id)
          .catch(() => undefined)
          .finally(() => {
            window.clearTimeout(timeoutId);
            finishLoading();
          });
      } else {
        setProfile(null);
        window.clearTimeout(timeoutId);
        finishLoading();
      }
    });

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted || initialResolved) return;
        setSession(data.session);
        setUser(data.session?.user ?? null);
        if (!data.session?.user?.id) {
          setProfile(null);
          return;
        }
        await loadProfile(data.session.user.id);
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
        setUser(null);
        setProfile(null);
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        finishLoading();
      });

    return () => {
      mounted = false;
      window.clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured) {
      await signOutUser();
    }
    setIsPasswordRecovery(false);
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  const isAdmin = Boolean(profile && profile.role === 'admin' && !profile.is_suspended);
  const isVerified = Boolean(profile && profile.verification_status === 'verified');
  const isSuspended = Boolean(profile && profile.is_suspended);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        isAdmin,
        isVerified,
        isSuspended,
        isPasswordRecovery,
        clearPasswordRecovery,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
