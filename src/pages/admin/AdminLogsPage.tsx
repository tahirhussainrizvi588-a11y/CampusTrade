import { useEffect, useState } from 'react';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { TableSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { fetchAdminActivityLogs } from '@/src/services/adminService';
import type { AdminActivityLog } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';
import { formatRelativeTime } from '@/src/utils/format';

export default function AdminLogsPage() {
  useDocumentTitle('Admin Activity Logs');
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchAdminActivityLogs();
      setLogs(list);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  if (loading) return <TableSkeleton rows={5} />;
  if (error) return <ErrorState message={error} onRetry={loadLogs} />;
  if (logs.length === 0) {
    return (
      <EmptyState
        title="No administrative actions logged yet"
        description="Moderation, verification, and directory updates will appear here."
      />
    );
  }

  return (
    <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {logs.map((log) => (
        <div key={log.id} className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {log.action.replace(/_/g, ' ')}{' '}
              <span className="font-normal text-slate-500">on {log.target_type}</span>
            </p>
            <p className="text-xs text-slate-600">
              By {log.admin?.full_name ?? 'Admin'} ({log.admin?.email ?? ''})
            </p>
            {Object.keys(log.details ?? {}).length > 0 && (
              <p className="mt-1 font-mono text-[11px] text-slate-500">
                {JSON.stringify(log.details)}
              </p>
            )}
          </div>
          <span className="shrink-0 text-xs text-slate-400">
            {formatRelativeTime(log.created_at)}
          </span>
        </div>
      ))}
    </div>
  );
}
