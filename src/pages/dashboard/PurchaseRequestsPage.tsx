import { useEffect, useState } from 'react';
import { Check, Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ReviewModal } from '@/src/components/marketplace/ReviewModal';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { TableSkeleton } from '@/src/components/ui/LoadingSkeleton';
import { VerifiedBadge } from '@/src/components/ui/VerifiedBadge';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  fetchReceivedRequests,
  fetchSentRequests,
  updatePurchaseRequestStatus,
} from '@/src/services/requestService';
import { fetchMyGivenReviewProductIds } from '@/src/services/reviewService';
import type { PurchaseRequest } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';
import { formatPrice, formatRelativeTime } from '@/src/utils/format';

export default function PurchaseRequestsPage() {
  useDocumentTitle('Purchase Requests');
  const { user } = useAuth();
  const { showToast, confirm } = useToast();

  const [tab, setTab] = useState<'received' | 'sent'>('received');
  const [received, setReceived] = useState<PurchaseRequest[]>([]);
  const [sent, setSent] = useState<PurchaseRequest[]>([]);
  const [reviewedProductIds, setReviewedProductIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewTarget, setReviewTarget] = useState<PurchaseRequest | null>(null);

  const loadAll = async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const [rec, snt, revIds] = await Promise.all([
        fetchReceivedRequests(user.id),
        fetchSentRequests(user.id),
        fetchMyGivenReviewProductIds(user.id),
      ]);
      setReceived(rec);
      setSent(snt);
      setReviewedProductIds(revIds);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user?.id]);

  const handleDecision = async (
    request: PurchaseRequest,
    nextStatus: 'accepted' | 'rejected' | 'cancelled'
  ) => {
    const labelMap = {
      accepted: 'Accept request?',
      rejected: 'Decline request?',
      cancelled: 'Cancel your request?',
    };
    const ok = await confirm({
      title: labelMap[nextStatus],
      description:
        nextStatus === 'accepted'
          ? 'The buyer will be notified so you can coordinate meetup details.'
          : nextStatus === 'rejected'
            ? 'The buyer will be notified that this request was declined.'
            : 'Your pending purchase request will be withdrawn.',
      confirmLabel:
        nextStatus === 'accepted' ? 'Accept' : nextStatus === 'rejected' ? 'Decline' : 'Cancel Request',
      destructive: nextStatus !== 'accepted',
    });
    if (!ok) return;

    try {
      await updatePurchaseRequestStatus(request.id, nextStatus);
      showToast('success', `Request ${nextStatus}`);
      await loadAll();
    } catch (err) {
      showToast('error', 'Could not update request', getFriendlyErrorMessage(err));
    }
  };

  const activeList = tab === 'received' ? received : sent;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Purchase Requests</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review offers from buyers or track requests you have sent.
        </p>
      </div>

      <div className="flex gap-1.5 rounded-xl bg-slate-200/70 p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('received')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
            tab === 'received'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Received ({received.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('sent')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
            tab === 'sent'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Sent ({sent.length})
        </button>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : activeList.length === 0 ? (
        <EmptyState
          title={tab === 'received' ? 'No incoming requests yet' : 'No sent requests yet'}
          description={
            tab === 'received'
              ? 'When students request one of your listings, it will appear here.'
              : 'Find an item in the marketplace and send a purchase request to the seller.'
          }
          actionLabel={tab === 'sent' ? 'Browse Marketplace' : undefined}
          actionTo={tab === 'sent' ? '/browse' : undefined}
        />
      ) : (
        <div className="space-y-3">
          {activeList.map((req) => {
            const otherParty = tab === 'received' ? req.buyer : req.seller;
            const canReview =
              tab === 'sent' &&
              req.status === 'accepted' &&
              req.product &&
              !reviewedProductIds.has(req.product.id);

            return (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-4 min-w-0">
                  {req.product && (
                    <Link to={`/products/${req.product.id}`} className="shrink-0">
                      <FallbackImage
                        src={req.product.product_images?.[0]?.image_url}
                        alt={req.product.title}
                        className="h-16 w-20 rounded-lg border border-slate-200 object-cover"
                      />
                    </Link>
                  )}

                  <div className="min-w-0">
                    {req.product && (
                      <Link
                        to={`/products/${req.product.id}`}
                        className="block truncate text-sm font-semibold text-slate-900 hover:text-emerald-800"
                      >
                        {req.product.title}
                      </Link>
                    )}

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      <span>{tab === 'received' ? 'From' : 'Seller'}:</span>
                      {otherParty ? (
                        <Link
                          to={`/profile/${otherParty.id}`}
                          className="font-medium text-slate-900 hover:underline"
                        >
                          {otherParty.full_name}
                        </Link>
                      ) : (
                        <span>Student</span>
                      )}
                      <VerifiedBadge status={otherParty?.verification_status} showLabel={false} />
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(req.created_at)}</span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-semibold capitalize text-slate-900">
                        Status: {req.status}
                      </span>
                      {req.offered_price !== null && (
                        <span className="font-mono text-emerald-900 tabular-nums">
                          Offer: Rs. {Number(req.offered_price).toLocaleString()}
                        </span>
                      )}
                      {req.product && (
                        <span className="font-mono text-slate-500 tabular-nums">
                          Listed:{' '}
                          {formatPrice(req.product.price, req.product.listing_type)}
                        </span>
                      )}
                    </div>

                    {req.message && (
                      <p className="mt-2 rounded-lg bg-stone-50 px-3 py-2 text-xs text-slate-700">
                        &ldquo;{req.message}&rdquo;
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {tab === 'received' && req.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDecision(req, 'accepted')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(req, 'rejected')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 px-3.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Decline
                      </button>
                    </>
                  )}

                  {tab === 'sent' && req.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleDecision(req, 'cancelled')}
                      className="inline-flex h-9 items-center rounded-lg border border-slate-300 px-3.5 text-xs font-medium text-slate-700 hover:bg-stone-50"
                    >
                      Cancel Request
                    </button>
                  )}

                  {canReview && (
                    <button
                      type="button"
                      onClick={() => setReviewTarget(req)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Star className="h-3.5 w-3.5" aria-hidden="true" />
                      Leave Review
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reviewTarget && user && reviewTarget.product && reviewTarget.seller && (
        <ReviewModal
          open={Boolean(reviewTarget)}
          onClose={() => setReviewTarget(null)}
          reviewerId={user.id}
          sellerId={reviewTarget.seller_id}
          sellerName={reviewTarget.seller.full_name}
          productId={reviewTarget.product.id}
          productTitle={reviewTarget.product.title}
          purchaseRequestId={reviewTarget.id}
          onSubmitted={loadAll}
        />
      )}
    </div>
  );
}
