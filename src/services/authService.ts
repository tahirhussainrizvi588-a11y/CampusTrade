import { assertSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { validateImageFile } from '@/src/lib/validation';
import type { Profile } from '@/src/types/database';
import { getAuthCallbackUrl } from '@/src/utils/authRedirect';

export interface SignUpPayload {
  email: string;
  password: string;
  fullName: string;
  universityId: string;
  department: string;
  registrationNumber: string;
}

export async function signUpWithEmail(payload: SignUpPayload) {
  assertSupabaseConfigured();
  const redirectTo = getAuthCallbackUrl();
  const { data, error } = await supabase.auth.signUp({
    email: payload.email.trim(),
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
  if (error) throw error;

  // When email confirmation is enabled, Supabase returns a user with an empty
  // identities array instead of an error if the email is already registered.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error(
      'An account with this email already exists. Please sign in or reset your password.'
    );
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
  }

  return data;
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
  const redirectTo = getAuthCallbackUrl('/reset-password');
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
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: {
      emailRedirectTo: getAuthCallbackUrl(),
    },
  });
  if (error) throw error;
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
