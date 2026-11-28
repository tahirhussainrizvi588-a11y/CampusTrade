import {
  Activity,
  Building2,
  Flag,
  FolderTree,
  LayoutGrid,
  Package,
  Users,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';

const ADMIN_LINKS = [
  { to: '/admin', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/admin/users', label: 'Students & Verification', icon: Users },
  { to: '/admin/listings', label: 'Manage Listings', icon: Package },
  { to: '/admin/reports', label: 'Reports Queue', icon: Flag },
  { to: '/admin/universities', label: 'Universities', icon: Building2 },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/logs', label: 'Activity Logs', icon: Activity },
];

export function AdminLayout() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 border-b border-slate-200 pb-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">Admin Console</h1>
        <p className="mt-1 text-sm text-slate-600">
          Moderate listings, verify students, resolve reports, and manage campus directories.
        </p>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-64">
          <nav
            aria-label="Admin navigation"
            className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {ADMIN_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-white hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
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
