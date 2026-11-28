import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { TableSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  adminResolveReport,
  adminToggleSuspension,
  adminUpdateProductStatus,
  fetchAllReportsForAdmin,
} from '@/src/services/adminService';
import type { Report, ReportStatus } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';
import { formatRelativeTime } from '@/src/utils/format';

export default function AdminReportsPage() {
  useDocumentTitle('Reports Queue');
  const { user } = useAuth();
  const { showToast, confirm } = useToast();

  const [reports, setReports] = useState<Report[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchAllReportsForAdmin();
      setReports(list);
      const initialNotes: Record<string, string> = {};
      for (const r of list) {
        initialNotes[r.id] = r.admin_notes ?? '';
      }
      setNotesById(initialNotes);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleStatusUpdate = async (report: Report, status: ReportStatus) => {
    if (!user?.id) return;
    try {
      await adminResolveReport(user.id, report.id, status, notesById[report.id] ?? '');
      showToast('success', `Report marked ${status}`);
      await loadReports();
    } catch (err) {
      showToast('error', 'Could not update report', getFriendlyErrorMessage(err));
    }
  };

  const handleRemoveReportedProduct = async (report: Report) => {
    if (!user?.id || !report.target_product) return;
    const ok = await confirm({
      title: 'Remove reported listing and resolve report?',
      description: `"${report.target_product.title}" will be removed from CampusTrade.`,
      confirmLabel: 'Remove & Resolve',
      destructive: true,
    });
    if (!ok) return;

    try {
      await adminUpdateProductStatus(
        user.id,
        report.target_product.id,
        'removed',
        report.target_product.title
      );
      await adminResolveReport(
        user.id,
        report.id,
        'resolved',
        notesById[report.id] || 'Listing removed following report review'
      );
      showToast('success', 'Listing removed and report resolved');
      await loadReports();
    } catch (err) {
      showToast('error', 'Action failed', getFriendlyErrorMessage(err));
    }
  };

  const handleSuspendReportedUser = async (report: Report) => {
    if (!user?.id || !report.target_user) return;
    const ok = await confirm({
      title: `Suspend ${report.target_user.full_name} and resolve report?`,
      description: 'The reported user account will be suspended.',
      confirmLabel: 'Suspend & Resolve',
      destructive: true,
    });
    if (!ok) return;

    try {
      await adminToggleSuspension(user.id, report.target_user.id, true, report.target_user.full_name);
      await adminResolveReport(
        user.id,
        report.id,
        'resolved',
        notesById[report.id] || 'User suspended following report review'
      );
      showToast('success', 'User suspended and report resolved');
      await loadReports();
    } catch (err) {
      showToast('error', 'Action failed', getFriendlyErrorMessage(err));
    }
  };

  if (loading) return <TableSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadReports} />;
  if (reports.length === 0) {
    return (
      <EmptyState
        title="No reports in queue"
        description="Student-submitted safety reports will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      {reports.map((report) => (
        <div key={report.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {report.target_type === 'product' ? 'Reported Listing' : 'Reported User'} ·{' '}
                {formatRelativeTime(report.created_at)} · Reported by{' '}
                {report.reporter?.full_name ?? 'Student'}
              </p>
              <h3 className="mt-1 text-base font-semibold text-slate-900">{report.reason}</h3>
              {report.target_product && (
                <Link
                  to={`/products/${report.target_product.id}`}
                  className="mt-0.5 inline-block text-xs font-medium text-emerald-800 hover:underline"
                >
                  Listing: {report.target_product.title} ({report.target_product.status})
                </Link>
              )}
              {report.target_user && (
                <Link
                  to={`/profile/${report.target_user.id}`}
                  className="mt-0.5 inline-block text-xs font-medium text-emerald-800 hover:underline"
                >
                  User: {report.target_user.full_name} ({report.target_user.email})
                </Link>
              )}
            </div>

            <span className="text-xs font-semibold capitalize text-slate-800">
              Status: {report.status}
            </span>
          </div>

          {report.details && (
            <p className="rounded-lg bg-stone-50 p-3 text-sm text-slate-700">{report.details}</p>
          )}

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={notesById[report.id] ?? ''}
              onChange={(e) => setNotesById((prev) => ({ ...prev, [report.id]: e.target.value }))}
              placeholder="Admin resolution notes..."
              aria-label="Admin resolution notes"
              className="h-9 flex-1 rounded-lg border border-slate-300 px-3 text-xs focus:border-slate-900 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              {report.target_type === 'product' &&
                report.target_product &&
                report.target_product.status !== 'removed' && (
                  <button
                    type="button"
                    onClick={() => handleRemoveReportedProduct(report)}
                    className="h-9 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800"
                  >
                    Remove Listing
                  </button>
                )}
              {report.target_type === 'user' &&
                report.target_user &&
                !report.target_user.is_suspended && (
                  <button
                    type="button"
                    onClick={() => handleSuspendReportedUser(report)}
                    className="h-9 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800"
                  >
                    Suspend User
                  </button>
                )}
              <button
                type="button"
                onClick={() => handleStatusUpdate(report, 'resolved')}
                className="h-9 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white hover:bg-emerald-900"
              >
                Mark Resolved
              </button>
              <button
                type="button"
                onClick={() => handleStatusUpdate(report, 'dismissed')}
                className="h-9 rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-stone-50"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
