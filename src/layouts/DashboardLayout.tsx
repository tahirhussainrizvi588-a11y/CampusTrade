import {
  Bell,
  Heart,
  Inbox,
  LayoutDashboard,
  MessageSquare,
  Package,
  PlusCircle,
  Settings,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useNotifications } from '@/src/context/NotificationContext';

const DASHBOARD_LINKS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/listings', label: 'My Listings', icon: Package },
  { to: '/dashboard/listings/new', label: 'Post an Item', icon: PlusCircle },
  { to: '/dashboard/wishlist', label: 'Saved Wishlist', icon: Heart },
  { to: '/dashboard/requests', label: 'Purchase Requests', icon: Inbox },
  { to: '/dashboard/messages', label: 'Messages', icon: MessageSquare, badgeType: 'messages' as const },
  { to: '/dashboard/notifications', label: 'Notifications', icon: Bell, badgeType: 'notifications' as const },
  { to: '/dashboard/profile', label: 'Profile Settings', icon: Settings },
];

export function DashboardLayout() {
  const { unreadMessageCount, unreadNotificationCount } = useNotifications();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-8 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-64">
          <nav
            aria-label="Dashboard navigation"
            className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {DASHBOARD_LINKS.map((item) => {
              const Icon = item.icon;
              const badge =
                item.badgeType === 'messages'
                  ? unreadMessageCount
                  : item.badgeType === 'notifications'
                    ? unreadNotificationCount
                    : 0;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-emerald-800 text-white'
                        : 'text-slate-700 hover:bg-white hover:text-slate-900'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {badge > 0 && (
                    <span className="rounded-full bg-rose-700 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                      {badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
