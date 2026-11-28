import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { VerifiedBadge } from '@/src/components/ui/VerifiedBadge';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { profileUpdateSchema } from '@/src/lib/validation';
import { updateOwnProfile, uploadUserAvatar } from '@/src/services/authService';
import { fetchUniversities } from '@/src/services/catalogService';
import type { University } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

export default function ProfileSettingsPage() {
  useDocumentTitle('Profile Settings');
  const { user, profile, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [universities, setUniversities] = useState<University[]>([]);
  const [fullName, setFullName] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [department, setDepartment] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchUniversities().then(setUniversities).catch(() => {});
  }, []);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? '');
      setUniversityId(profile.university_id ?? '');
      setDepartment(profile.department ?? '');
      setRegistrationNumber(profile.registration_number ?? '');
      setPhone(profile.phone ?? '');
      setBio(profile.bio ?? '');
    }
  }, [profile]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;
    setUploadingAvatar(true);
    try {
      await uploadUserAvatar(user.id, file);
      await refreshProfile();
      showToast('success', 'Profile photo updated');
    } catch (err) {
      showToast('error', 'Avatar upload failed', getFriendlyErrorMessage(err));
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    const parsed = profileUpdateSchema.safeParse({
      fullName,
      universityId: universityId || null,
      department,
      registrationNumber,
      phone,
      bio,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid profile data');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await updateOwnProfile(user.id, {
        full_name: parsed.data.fullName,
        university_id: parsed.data.universityId || null,
        department: parsed.data.department,
        registration_number: parsed.data.registrationNumber,
        phone: parsed.data.phone ?? null,
        bio: parsed.data.bio,
      });
      await refreshProfile();
      showToast('success', 'Profile saved');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <FallbackImage
              src={profile?.avatar_url}
              alt={profile?.full_name ?? 'Profile avatar'}
              className="h-16 w-16 rounded-full border border-slate-200 object-cover"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-bold text-slate-900">
                  {profile?.full_name ?? 'Your Profile'}
                </h1>
                <VerifiedBadge status={profile?.verification_status} />
              </div>
              <p className="text-xs text-slate-500">{profile?.email}</p>
            </div>
          </div>

          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-stone-50 self-start sm:self-auto">
            <Upload className="h-4 w-4" aria-hidden="true" />
            {uploadingAvatar ? 'Uploading...' : 'Upload Photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploadingAvatar}
              onChange={handleAvatarUpload}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
      >
        <h2 className="text-base font-semibold text-slate-900">Student Details</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-slate-800">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prof-uni" className="block text-sm font-medium text-slate-800">
              University
            </label>
            <select
              id="prof-uni"
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            >
              <option value="">Select university</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.short_name} — {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="prof-dept" className="block text-sm font-medium text-slate-800">
              Department
            </label>
            <input
              id="prof-dept"
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prof-reg" className="block text-sm font-medium text-slate-800">
              Registration Number
            </label>
            <input
              id="prof-reg"
              type="text"
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prof-phone" className="block text-sm font-medium text-slate-800">
              Phone (optional)
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="03XX-XXXXXXX"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-sm font-medium text-slate-800">
            Short Bio
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share your hostel/campus availability or courses..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 p-3.5 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
          />
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-11 rounded-lg bg-emerald-800 px-6 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
