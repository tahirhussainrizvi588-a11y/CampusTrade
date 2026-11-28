import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { TableSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { fetchAdminStats } from '@/src/services/adminService';
import type { AdminStats } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

export default function AdminOverviewPage() {
  useDocumentTitle('Admin Overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAdminStats();
      setStats(data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  if (loading) return <TableSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadStats} />;

  const cards = [
    { label: 'Total Students', value: stats?.totalStudents ?? 0, to: '/admin/users' },
    { label: 'Total Products', value: stats?.totalProducts ?? 0, to: '/admin/listings' },
    { label: 'Active Listings', value: stats?.activeListings ?? 0, to: '/admin/listings' },
    { label: 'Pending Verifications', value: stats?.pendingVerifications ?? 0, to: '/admin/users' },
    { label: 'Reported Products', value: stats?.reportedProducts ?? 0, to: '/admin/reports' },
    { label: 'Reported Users', value: stats?.reportedUsers ?? 0, to: '/admin/reports' },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-slate-900 transition-colors"
          >
            <p className="text-xs font-medium text-slate-600">{card.label}</p>
            <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {card.value}
            </p>
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">Moderation Workflows</h2>
        <p className="mt-1 text-sm text-slate-600">
          Every administrative decision is enforced via Supabase Row Level Security and recorded in
          the activity audit log.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            to="/admin/users"
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Review Pending Verifications
          </Link>
          <Link
            to="/admin/reports"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-stone-50"
          >
            Open Reports Queue
          </Link>
          <Link
            to="/admin/logs"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-stone-50"
          >
            View Audit Logs
          </Link>
        </div>
      </div>
    </div>
  );
}
