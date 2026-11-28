import { useEffect, useState } from 'react';
import { Heart, Inbox, MessageSquare, Package, PlusCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { VerifiedBadge } from '@/src/components/ui/VerifiedBadge';
import { useAuth } from '@/src/context/AuthContext';
import { useNotifications } from '@/src/context/NotificationContext';
import { useWishlist } from '@/src/context/WishlistContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { fetchSellerProducts } from '@/src/services/catalogService';
import { fetchReceivedRequests, fetchSentRequests } from '@/src/services/requestService';

export default function DashboardOverviewPage() {
  useDocumentTitle('Dashboard');
  const { user, profile } = useAuth();
  const { wishlistIds } = useWishlist();
  const { unreadMessageCount, unreadNotificationCount } = useNotifications();

  const [activeListings, setActiveListings] = useState(0);
  const [pendingReceived, setPendingReceived] = useState(0);
  const [pendingSent, setPendingSent] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    setLoading(true);
    Promise.all([
      fetchSellerProducts(user.id),
      fetchReceivedRequests(user.id),
      fetchSentRequests(user.id),
    ])
      .then(([products, received, sent]) => {
        setActiveListings(products.filter((p) => p.status === 'available').length);
        setPendingReceived(received.filter((r) => r.status === 'pending').length);
        setPendingSent(sent.filter((r) => r.status === 'pending').length);
      })
      .catch(() => {
        // Keep zero fallback on transient load error
      })
      .finally(() => setLoading(false));
  }, [user?.id]);

  return (
    <div className="space-y-8">
      {/* Greeting Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Hello, {profile?.full_name?.split(' ')[0] ?? 'Student'}
            </h1>
            <VerifiedBadge status={profile?.verification_status} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {profile?.university?.name ?? 'Update your university in Profile Settings'}
            {profile?.department ? ` · ${profile.department}` : ''}
          </p>
        </div>

        <Link
          to="/dashboard/listings/new"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          Post an Item
        </Link>
      </div>

      {/* Verification Callout if Pending or Rejected */}
      {profile && profile.verification_status !== 'verified' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
          <p className="text-sm font-semibold text-slate-900">
            Student Verification Status:{' '}
            <span className="capitalize">{profile.verification_status}</span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">
            {profile.verification_status === 'pending'
              ? 'An administrator will review your university and registration number to grant your verified student badge.'
              : 'Your verification was declined. Please check your university and registration number in Profile Settings.'}
          </p>
          <Link
            to="/dashboard/profile"
            className="mt-2 inline-block text-xs font-semibold text-emerald-900 underline"
          >
            Review Profile Settings
          </Link>
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          to="/dashboard/listings"
          className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-800 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Active Listings</span>
            <Package className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : activeListings}
          </p>
        </Link>

        <Link
          to="/dashboard/requests"
          className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-800 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Pending Requests</span>
            <Inbox className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : pendingReceived + pendingSent}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {pendingReceived} received · {pendingSent} sent
          </p>
        </Link>

        <Link
          to="/dashboard/messages"
          className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-800 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Unread Messages</span>
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {unreadMessageCount}
          </p>
        </Link>

        <Link
          to="/dashboard/wishlist"
          className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-800 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Saved Wishlist</span>
            <Heart className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {wishlistIds.size}
          </p>
        </Link>
      </div>

      {/* Quick Summary Links */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">Quick Shortcuts</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link
            to="/browse"
            className="rounded-xl border border-slate-200 p-4 text-sm font-medium text-slate-800 hover:bg-stone-50"
          >
            Browse Campus Catalog
          </Link>
          <Link
            to="/dashboard/notifications"
            className="rounded-xl border border-slate-200 p-4 text-sm font-medium text-slate-800 hover:bg-stone-50"
          >
            Notifications ({unreadNotificationCount} unread)
          </Link>
          <Link
            to="/dashboard/profile"
            className="rounded-xl border border-slate-200 p-4 text-sm font-medium text-slate-800 hover:bg-stone-50"
          >
            Edit Student Profile
          </Link>
        </div>
      </div>
    </div>
  );
}
