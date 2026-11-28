import { useEffect, useState } from 'react';
import { Flag, Star } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { ProductCard } from '@/src/components/marketplace/ProductCard';
import { ReportModal } from '@/src/components/marketplace/ReportModal';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { ProductGridSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { VerifiedBadge } from '@/src/components/ui/VerifiedBadge';
import { useAuth } from '@/src/context/AuthContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { fetchProfileById } from '@/src/services/authService';
import { fetchSellerProducts } from '@/src/services/catalogService';
import { fetchReviewsForSeller } from '@/src/services/reviewService';
import type { ProductWithDetails, Profile, Review } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';
import { formatDate } from '@/src/utils/format';

export default function PublicProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [products, setProducts] = useState<ProductWithDetails[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);

  useDocumentTitle(profile?.full_name ?? 'Student Profile');

  const loadData = async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [prof, items, revs] = await Promise.all([
        fetchProfileById(id),
        fetchSellerProducts(id),
        fetchReviewsForSeller(id),
      ]);
      setProfile(prof);
      setProducts(items.filter((p) => p.status === 'available'));
      setReviews(revs);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <ProductGridSkeleton count={3} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState message={error} onRetry={loadData} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Student not found</h1>
      </div>
    );
  }

  const isOwnProfile = user?.id === profile.id;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      {/* Header Card */}
      <div className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <FallbackImage
            src={profile.avatar_url}
            alt={profile.full_name}
            className="h-16 w-16 rounded-full border border-slate-200 object-cover"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-slate-900">
                {profile.full_name}
              </h1>
              <VerifiedBadge status={profile.verification_status} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {profile.university?.name ?? 'University Student'}
              {profile.department ? ` · ${profile.department}` : ''}
            </p>
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-500 tabular-nums">
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                {Number(profile.average_rating).toFixed(1)} ({profile.review_count} reviews)
              </span>
              <span aria-hidden="true">·</span>
              <span>Joined {formatDate(profile.created_at)}</span>
            </div>
          </div>
        </div>

        {!isOwnProfile && user && (
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:border-rose-200 hover:text-rose-700"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Report User
          </button>
        )}
      </div>

      {profile.bio && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">About</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">{profile.bio}</p>
        </div>
      )}

      {/* Active Listings */}
      <section>
        <h2 className="font-display text-xl font-bold text-slate-900">
          Active Listings ({products.length})
        </h2>
        <div className="mt-4">
          {products.length === 0 ? (
            <EmptyState
              title="No active listings"
              description="This student currently has no active items on CampusTrade."
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Reviews */}
      <section>
        <h2 className="font-display text-xl font-bold text-slate-900">
          Peer Reviews ({reviews.length})
        </h2>
        <div className="mt-4 space-y-3">
          {reviews.length === 0 ? (
            <EmptyState
              title="No reviews yet"
              description="Reviews appear here after students complete accepted campus requests."
            />
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {rev.reviewer?.full_name ?? 'Student'}
                    </span>
                    <VerifiedBadge status={rev.reviewer?.verification_status} showLabel={false} />
                    <span className="text-xs text-slate-500">· {formatDate(rev.created_at)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-slate-900 tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                    {rev.rating} / 5
                  </div>
                </div>
                {rev.product && (
                  <p className="mt-1 text-xs text-slate-500">Item: {rev.product.title}</p>
                )}
                {rev.comment && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{rev.comment}</p>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="user"
        targetId={profile.id}
        targetLabel={profile.full_name}
      />
    </div>
  );
}
