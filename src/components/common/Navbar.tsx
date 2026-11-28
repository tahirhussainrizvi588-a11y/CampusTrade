import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/src/context/AuthContext';
import { useNotifications } from '@/src/context/NotificationContext';
import { useToast } from '@/src/context/ToastContext';

export function Navbar() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const { unreadNotificationCount, unreadMessageCount } = useNotifications();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile?.avatar_url]);

  useEffect(() => {
    setMobileOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileMenuOpen]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      setMobileOpen(false);
      setProfileMenuOpen(false);
      showToast('success', 'Signed out successfully', 'Sign in again anytime to access your account.');
      navigate('/login', { replace: true });
    } catch {
      showToast('error', 'Could not sign out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
      isActive
        ? 'text-emerald-800 underline underline-offset-8 decoration-2'
        : 'text-slate-600 hover:text-slate-900'
    }`;

  const displayName = profile?.full_name?.trim() || user?.email?.split('@')[0] || 'Account';
  const firstName = displayName.split(' ')[0];
  const hasValidAvatar = Boolean(
    profile?.avatar_url &&
      !avatarFailed &&
      (profile.avatar_url.startsWith('https://') ||
        profile.avatar_url.startsWith('http://') ||
        profile.avatar_url.startsWith('/'))
  );

  return (
    <header className="md:sticky md:top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          CampusTrade
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          <NavLink to="/browse" className={navLinkClass}>
            Browse
          </NavLink>
          <NavLink to="/dashboard/listings/new" className={navLinkClass}>
            Sell Item
          </NavLink>
          <NavLink to="/dashboard" className={navLinkClass}>
            Dashboard
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin
            </NavLink>
          )}
        </nav>

        {/* Zone 3: Action Cluster */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {user ? (
            <>
              <Link
                to="/dashboard/messages"
                aria-label={`Messages${unreadMessageCount > 0 ? ` (${unreadMessageCount} unread)` : ''}`}
                className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-stone-100 hover:text-slate-900 transition-colors"
              >
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
                {unreadMessageCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-800 px-1 text-[10px] font-semibold text-white tabular-nums">
                    {unreadMessageCount > 9 ? '9+' : unreadMessageCount}
                  </span>
                )}
              </Link>

              <Link
                to="/dashboard/notifications"
                aria-label={`Notifications${unreadNotificationCount > 0 ? ` (${unreadNotificationCount} unread)` : ''}`}
                className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-stone-100 hover:text-slate-900 transition-colors"
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-700 px-1 text-[10px] font-semibold text-white tabular-nums">
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </span>
                )}
              </Link>

              {/* User Profile Dropdown (Desktop & Mobile) */}
              <div ref={profileMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setProfileMenuOpen((prev) => !prev);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label="Open account menu"
                  className="inline-flex h-9 sm:h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 sm:px-3 text-sm font-medium text-slate-800 hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {hasValidAvatar ? (
                    <img
                      src={profile!.avatar_url!}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="h-6 w-6 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-800 shrink-0">
                      <User className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                  <span className="max-w-[68px] sm:max-w-[130px] truncate">{firstName}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform duration-150 ${
                      profileMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    aria-label="User account menu"
                    className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg z-50"
                  >
                    <div className="border-b border-slate-100 px-4 py-2.5">
                      <p className="truncate text-sm font-semibold text-slate-900">{displayName}</p>
                      <p className="truncate text-xs text-slate-500">{profile?.email ?? user.email}</p>
                    </div>

                    <div className="py-1">
                      <Link
                        role="menuitem"
                        to={`/profile/${user.id}`}
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-stone-50 hover:text-slate-900 transition-colors"
                      >
                        <User className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        My Profile
                      </Link>
                      <Link
                        role="menuitem"
                        to="/dashboard"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-stone-50 hover:text-slate-900 transition-colors"
                      >
                        <LayoutDashboard className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        My Dashboard
                      </Link>
                      <Link
                        role="menuitem"
                        to="/dashboard/profile"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-stone-50 hover:text-slate-900 transition-colors"
                      >
                        <Settings className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        Account Settings
                      </Link>
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        disabled={signingOut}
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60 transition-colors"
                      >
                        <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {signingOut ? 'Signing out...' : 'Sign Out'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <Link
              to="/login"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              setProfileMenuOpen(false);
              setMobileOpen((prev) => !prev);
            }}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-stone-50 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            <Link
              to="/browse"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-stone-100"
            >
              Browse Marketplace
            </Link>
            <Link
              to="/dashboard/listings/new"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-stone-100"
            >
              Post a Listing
            </Link>
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-stone-100"
                >
                  My Dashboard
                </Link>
                <Link
                  to={`/profile/${user.id}`}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-stone-100"
                >
                  My Profile
                </Link>
                <Link
                  to="/dashboard/profile"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-stone-100"
                >
                  Account Settings
                </Link>
                <Link
                  to="/dashboard/wishlist"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-stone-100"
                >
                  Saved Wishlist
                </Link>
                <Link
                  to="/dashboard/requests"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-stone-100"
                >
                  Purchase Requests
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Admin Console
                  </Link>
                )}
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={handleSignOut}
                  className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  {signingOut ? 'Signing out...' : 'Sign Out'}
                </button>
              </>
            ) : (
              <div className="pt-2 flex flex-col gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-emerald-800 px-4 py-2.5 text-center text-sm font-medium text-white"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-center text-sm font-medium text-slate-800"
                >
                  Create Student Account
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
