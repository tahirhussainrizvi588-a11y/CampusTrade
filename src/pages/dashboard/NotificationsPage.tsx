import { CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { TableSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { useNotifications } from '@/src/context/NotificationContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { formatRelativeTime, safeInternalPath } from '@/src/utils/format';

export default function NotificationsPage() {
  useDocumentTitle('Notifications');
  const navigate = useNavigate();
  const { notifications, unreadNotificationCount, loading, markAsRead, markAllAsRead } =
    useNotifications();

  const handleOpen = async (id: string, link: string | null, isRead: boolean) => {
    if (!isRead) {
      await markAsRead(id);
    }
    if (link) {
      navigate(safeInternalPath(link, '/dashboard'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-600">
            Live updates for purchase requests, messages, listings, and account verification.
          </p>
        </div>

        {unreadNotificationCount > 0 && (
          <button
            type="button"
            onClick={() => markAllAsRead()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-stone-50"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all as read
          </button>
        )}
      </div>

      {loading && notifications.length === 0 ? (
        <TableSkeleton rows={5} />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="You are all caught up"
          description="Notifications for new messages, purchase requests, and verification updates will appear here."
        />
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleOpen(item.id, item.link, item.is_read)}
              className={`flex w-full items-start justify-between gap-4 p-4 text-left transition-colors ${
                item.is_read ? 'bg-white hover:bg-stone-50' : 'bg-emerald-50/50 hover:bg-emerald-50'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                  {!item.is_read && (
                    <span className="text-[11px] font-semibold text-emerald-800">Unread</span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-600">{item.body}</p>
              </div>
              <span className="shrink-0 text-xs text-slate-400">
                {formatRelativeTime(item.created_at)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
