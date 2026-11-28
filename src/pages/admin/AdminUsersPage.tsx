import { useEffect, useState } from 'react';
import { Ban, CheckCircle, RotateCcw, XCircle } from 'lucide-react';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { TableSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { VerifiedBadge } from '@/src/components/ui/VerifiedBadge';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  adminToggleSuspension,
  adminUpdateVerification,
  fetchAllProfilesForAdmin,
} from '@/src/services/adminService';
import type { Profile, VerificationStatus } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

export default function AdminUsersPage() {
  useDocumentTitle('Students & Verification');
  const { user } = useAuth();
  const { showToast, confirm } = useToast();

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'verified' | 'rejected' | 'suspended'>(
    'all'
  );
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfiles = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchAllProfilesForAdmin();
      setProfiles(list);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const handleVerification = async (target: Profile, status: VerificationStatus) => {
    if (!user?.id) return;
    try {
      await adminUpdateVerification(user.id, target.id, status, target.full_name);
      setProfiles((prev) =>
        prev.map((p) => (p.id === target.id ? { ...p, verification_status: status } : p))
      );
      showToast('success', `${target.full_name} marked ${status}`);
    } catch (err) {
      showToast('error', 'Action failed', getFriendlyErrorMessage(err));
    }
  };

  const handleSuspension = async (target: Profile, suspend: boolean) => {
    if (!user?.id) return;
    const ok = await confirm({
      title: suspend ? `Suspend ${target.full_name}?` : `Restore ${target.full_name}?`,
      description: suspend
        ? 'The student will be locked out of posting, messaging, and sending requests.'
        : 'The student will regain full access to CampusTrade.',
      confirmLabel: suspend ? 'Suspend Account' : 'Restore Account',
      destructive: suspend,
    });
    if (!ok) return;

    try {
      await adminToggleSuspension(user.id, target.id, suspend, target.full_name);
      setProfiles((prev) =>
        prev.map((p) => (p.id === target.id ? { ...p, is_suspended: suspend } : p))
      );
      showToast('success', suspend ? 'Account suspended' : 'Account restored');
    } catch (err) {
      showToast('error', 'Action failed', getFriendlyErrorMessage(err));
    }
  };

  const filtered = profiles.filter((p) => {
    if (filter === 'suspended' && !p.is_suspended) return false;
    if (filter !== 'all' && filter !== 'suspended' && p.verification_status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.registration_number.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-200/70 p-1 w-fit">
          {(['all', 'pending', 'verified', 'rejected', 'suspended'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                filter === tab
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or reg #..."
          aria-label="Search students"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm sm:w-64 focus:border-slate-900 focus:outline-none"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadProfiles} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching accounts"
          description="Try another filter or search term."
        />
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{p.full_name}</span>
                  <VerifiedBadge status={p.verification_status} />
                  {p.role === 'admin' && (
                    <span className="text-xs font-semibold text-slate-700">· Admin</span>
                  )}
                  {p.is_suspended && (
                    <span className="text-xs font-semibold text-rose-700">· Suspended</span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  {p.email} · {p.university?.short_name ?? 'No university'} ·{' '}
                  {p.department || 'No dept'} · Reg: {p.registration_number || 'N/A'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 capitalize">
                  Verification: {p.verification_status}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {p.verification_status !== 'verified' && (
                  <button
                    type="button"
                    onClick={() => handleVerification(p, 'verified')}
                    className="inline-flex h-9 items-center gap-1 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white hover:bg-emerald-900"
                  >
                    <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Verify
                  </button>
                )}
                {p.verification_status !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => handleVerification(p, 'rejected')}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-stone-50"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Reject
                  </button>
                )}
                {p.id !== user?.id && (
                  <button
                    type="button"
                    onClick={() => handleSuspension(p, !p.is_suspended)}
                    className={`inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold ${
                      p.is_suspended
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border border-rose-200 text-rose-700 hover:bg-rose-50'
                    }`}
                  >
                    {p.is_suspended ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Restore
                      </>
                    ) : (
                      <>
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                        Suspend
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
