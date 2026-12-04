import type { Session, User } from '@supabase/supabase-js';
import { assertSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { validateImageFile } from '@/src/lib/validation';
import type { Profile } from '@/src/types/database';
import { getAuthCallbackUrl, setPendingAuthFlow } from '@/src/utils/authRedirect';
import { isAlreadyExistsAuthError } from '@/src/utils/errors';

export interface SignUpPayload {
  email: string;
  password: string;
  fullName: string;
  universityId: string;
  department: string;
  registrationNumber: string;
}

export interface SignUpOutcome {
  status: 'signed_in' | 'confirmation_sent' | 'existing_account';
  user: User | null;
  session: Session | null;
  email: string;
}

export async function checkAccountExistsByEmail(email: string): Promise<boolean> {
  assertSupabaseConfigured();
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return false;

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', normalizedEmail)
      .limit(1)
      .maybeSingle();
    if (error) return false;
    return Boolean(data?.id);
  } catch {
    return false;
  }
}

export async function signUpWithEmail(payload: SignUpPayload): Promise<SignUpOutcome> {
  assertSupabaseConfigured();
  const normalizedEmail = payload.email.trim();

  const alreadyRegisteredInProfiles = await checkAccountExistsByEmail(normalizedEmail);
  if (alreadyRegisteredInProfiles) {
    return {
      status: 'existing_account',
      user: null,
      session: null,
      email: normalizedEmail,
    };
  }

  setPendingAuthFlow('signup');
  const redirectTo = getAuthCallbackUrl();
  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: payload.password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        full_name: payload.fullName.trim(),
        university_id: payload.universityId,
        department: payload.department.trim(),
        registration_number: payload.registrationNumber.trim(),
      },
    },
  });

  if (error) {
    if (isAlreadyExistsAuthError(error)) {
      return {
        status: 'existing_account',
        user: null,
        session: null,
        email: normalizedEmail,
      };
    }
    throw error;
  }

  if (!data.user && !data.session) {
    throw new Error(
      'Registration was not confirmed by Supabase. Please try again in a moment.'
    );
  }

  // When email confirmation is enabled, Supabase returns a user with an empty
  // identities array instead of an error if the account already exists.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return {
      status: 'existing_account',
      user: data.user,
      session: null,
      email: normalizedEmail,
    };
  }

  // If email confirmation is disabled and a session is immediately active,
  // verify the profile row carries the selected university_id.
  if (data.session && data.user) {
    const { data: profileRow, error: profileReadErr } = await supabase
      .from('profiles')
      .select('id, university_id')
      .eq('id', data.user.id)
      .maybeSingle();

    if (!profileReadErr && profileRow && profileRow.university_id !== payload.universityId) {
      const { error: profileUpdateErr } = await supabase
        .from('profiles')
        .update({ university_id: payload.universityId })
        .eq('id', data.user.id);
      if (profileUpdateErr) throw profileUpdateErr;
    }

    return {
      status: 'signed_in',
      user: data.user,
      session: data.session,
      email: normalizedEmail,
    };
  }

  if (!data.user?.id) {
    throw new Error(
      'Registration could not be verified by Supabase. Please check your details and try again.'
    );
  }

  if (data.user.email_confirmed_at) {
    return {
      status: 'existing_account',
      user: data.user,
      session: null,
      email: normalizedEmail,
    };
  }

  return {
    status: 'confirmation_sent',
    user: data.user,
    session: null,
    email: normalizedEmail,
  };
}

export async function signInWithEmail(email: string, password: string) {
  assertSupabaseConfigured();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  return data;
}

export async function signOutUser() {
  assertSupabaseConfigured();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function sendPasswordResetEmail(email: string) {
  assertSupabaseConfigured();
  setPendingAuthFlow('recovery');
  const redirectTo = getAuthCallbackUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo,
  });
  if (error) throw error;
}

export async function updateUserPassword(newPassword: string) {
  assertSupabaseConfigured();
  const { data, error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
  return data;
}

export async function resendVerificationEmail(email: string) {
  assertSupabaseConfigured();
  setPendingAuthFlow('signup');
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: {
      emailRedirectTo: getAuthCallbackUrl(),
    },
  });
  if (error) throw error;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function ensureProfileForAuthenticatedUser(user: User): Promise<Profile | null> {
  assertSupabaseConfigured();
  if (!user?.id) return null;

  const existing = await fetchProfileById(user.id).catch(() => null);
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawUniId = typeof meta.university_id === 'string' ? meta.university_id.trim() : '';
  const validUniId = UUID_REGEX.test(rawUniId) ? rawUniId : null;

  if (existing) {
    if (!existing.university_id && validUniId) {
      await supabase
        .from('profiles')
        .update({ university_id: validUniId })
        .eq('id', user.id)
        .then(undefined, () => undefined);
      return await fetchProfileById(user.id).catch(() => existing);
    }
    return existing;
  }

  const rawName = typeof meta.full_name === 'string' ? meta.full_name.trim() : '';
  const emailPrefix = (user.email ?? 'Student').split('@')[0].trim();
  let fullName = rawName || emailPrefix || 'Student User';
  if (fullName.length < 2) fullName = 'Student User';

  const department =
    typeof meta.department === 'string' ? meta.department.trim().slice(0, 120) : '';
  const registrationNumber =
    typeof meta.registration_number === 'string'
      ? meta.registration_number.trim().slice(0, 80)
      : '';

  // Safe idempotent insert matching profiles_self_insert RLS policy;
  // ignoreDuplicates ensures we never overwrite or duplicate a trigger-created row.
  await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        email: user.email ?? '',
        full_name: fullName.slice(0, 120),
        university_id: validUniId,
        department,
        registration_number: registrationNumber,
        role: 'student',
        verification_status: 'pending',
        is_suspended: false,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    )
    .then(undefined, () => undefined);

  return await fetchProfileById(user.id).catch(() => null);
}

export async function fetchProfileById(userId: string): Promise<Profile | null> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('profiles')
    .select('*, university:universities(*)')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function updateOwnProfile(
  userId: string,
  updates: {
    full_name: string;
    university_id: string | null;
    department: string;
    registration_number: string;
    phone?: string | null;
    bio: string;
  }
): Promise<Profile> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: updates.full_name.trim(),
      university_id: updates.university_id || null,
      department: updates.department.trim(),
      registration_number: updates.registration_number.trim(),
      phone: updates.phone?.trim() || null,
      bio: updates.bio.trim(),
    })
    .eq('id', userId)
    .select('*, university:universities(*)')
    .single();
  if (error) throw error;
  return data as Profile;
}

export async function uploadUserAvatar(userId: string, file: File): Promise<string> {
  assertSupabaseConfigured();
  const validationError = validateImageFile(file);
  if (validationError) throw new Error(validationError);

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type,
    });
  if (uploadError) throw uploadError;

  const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(filePath);
  const avatarUrl = urlData.publicUrl;

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', userId);
  if (updateError) throw updateError;

  return avatarUrl;
}
