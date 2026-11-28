import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Flag,
  Heart,
  MapPin,
  MessageSquare,
  Send,
  Star,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ReportModal } from '@/src/components/marketplace/ReportModal';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { FallbackImage } from '@/src/components/ui/FallbackImage';
import { VerifiedBadge } from '@/src/components/ui/VerifiedBadge';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useWishlist } from '@/src/context/WishlistContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { purchaseRequestSchema } from '@/src/lib/validation';
import {
  fetchProductById,
  incrementProductViews,
  updateProductStatus,
} from '@/src/services/catalogService';
import { getOrCreateConversation } from '@/src/services/messagingService';
import {
  createPurchaseRequest,
  fetchPendingRequestForProduct,
} from '@/src/services/requestService';
import type { ProductStatus, ProductWithDetails, PurchaseRequest } from '@/src/types/database';
import { getFriendlyErrorMessage } from '@/src/utils/errors';
import {
  conditionLabel,
  formatPrice,
  formatRelativeTime,
  listingTypeLabel,
  productStatusLabel,
} from '@/src/utils/format';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isSuspended } = useAuth();
  const { showToast, confirm } = useToast();
  const { isSaved, toggleSave } = useWishlist();

  const [product, setProduct] = useState<ProductWithDetails | null>(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [existingRequest, setExistingRequest] = useState<PurchaseRequest | null>(null);
  const [requestMessage, setRequestMessage] = useState('');
  const [offeredPrice, setOfferedPrice] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useDocumentTitle(product?.title ?? 'Listing Details');

  const loadProduct = async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchProductById(id);
      setProduct(data);
      setSelectedImageIdx(0);
      if (data) {
        incrementProductViews(data.id).catch(() => {});
        if (user?.id && data.seller_id !== user.id) {
          const pending = await fetchPendingRequestForProduct(data.id, user.id);
          setExistingRequest(pending);
        }
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProduct();
  }, [id, user?.id]);

  const isOwner = Boolean(user?.id && product?.seller_id === user.id);
  const saved = product ? isSaved(product.id) : false;

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: `/products/${id}` } });
      return;
    }
    if (!product) return;

    const parsedOffer = offeredPrice.trim() ? Number(offeredPrice) : null;
    const parsed = purchaseRequestSchema.safeParse({
      message: requestMessage,
      offeredPrice: parsedOffer,
    });
    if (!parsed.success) {
      showToast('error', 'Check your request', parsed.error.issues[0]?.message);
      return;
    }

    setSendingRequest(true);
    try {
      const created = await createPurchaseRequest({
        productId: product.id,
        buyerId: user.id,
        sellerId: product.seller_id,
        message: parsed.data.message,
        offeredPrice: parsed.data.offeredPrice,
      });
      setExistingRequest(created);
      setRequestMessage('');
      setOfferedPrice('');
      showToast('success', 'Purchase request sent', 'The seller has been notified.');
    } catch (err) {
      showToast('error', 'Could not send request', getFriendlyErrorMessage(err));
    } finally {
      setSendingRequest(false);
    }
  };

  const handleMessageSeller = async () => {
    if (!user) {
      navigate('/login', { state: { from: `/products/${id}` } });
      return;
    }
    if (!product) return;
    setStartingChat(true);
    try {
      const conv = await getOrCreateConversation({
        productId: product.id,
        buyerId: user.id,
        sellerId: product.seller_id,
      });
      navigate(`/dashboard/messages?conversation=${conv.id}`);
    } catch (err) {
      showToast('error', 'Could not start conversation', getFriendlyErrorMessage(err));
    } finally {
      setStartingChat(false);
    }
  };

  const handleStatusChange = async (nextStatus: ProductStatus) => {
    if (!product) return;
    const accepted = await confirm({
      title: `Mark listing as ${productStatusLabel(nextStatus)}?`,
      description:
        nextStatus === 'sold'
          ? 'This will remove the item from active marketplace search results.'
          : 'You can change the status back to Available anytime from My Listings.',
      confirmLabel: `Mark ${productStatusLabel(nextStatus)}`,
    });
    if (!accepted) return;

    try {
      await updateProductStatus(product.id, nextStatus);
      setProduct({ ...product, status: nextStatus });
      showToast('success', `Listing marked ${productStatusLabel(nextStatus).toLowerCase()}`);
    } catch (err) {
      showToast('error', 'Could not update status', getFriendlyErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="aspect-[4/3] animate-pulse rounded-2xl bg-slate-200 lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <div className="h-8 w-3/4 animate-pulse rounded bg-slate-200" />
            <div className="h-6 w-1/3 animate-pulse rounded bg-slate-200" />
            <div className="h-32 w-full animate-pulse rounded-xl bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState message={error} onRetry={loadProduct} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Listing not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          This listing may have been deleted or removed by an administrator.
        </p>
        <Link
          to="/browse"
          className="mt-6 inline-flex rounded-lg bg-emerald-800 px-4 py-2 text-sm font-medium text-white"
        >
          Browse Marketplace
        </Link>
      </div>
    );
  }

  const images = product.product_images ?? [];
  const activeImage = images[selectedImageIdx]?.image_url ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs text-slate-500">
        <Link to="/browse" className="hover:text-slate-900">
          Browse
        </Link>
        <span aria-hidden="true">/</span>
        {product.category && (
          <>
            <Link to={`/browse?category=${product.category.id}`} className="hover:text-slate-900">
              {product.category.name}
            </Link>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span className="truncate text-slate-800">{product.title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Sticky Image Gallery */}
        <div className="lg:col-span-7">
          <div className="lg:sticky lg:top-24 space-y-3">
            <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-stone-100">
              <FallbackImage
                src={activeImage}
                alt={product.title}
                fallbackLabel={product.category?.name ?? 'Campus listing'}
                eager
                className="h-full w-full object-cover"
              />
            </div>

            {images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`h-20 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                      idx === selectedImageIdx ? 'border-emerald-800' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <FallbackImage
                      src={img.image_url}
                      alt={`${product.title} thumbnail ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Description Section */}
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Description</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {product.description}
              </p>

              {product.exchange_for && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold text-slate-700">Looking to exchange for</p>
                  <p className="mt-1 text-sm text-slate-900">{product.exchange_for}</p>
                </div>
              )}

              {product.location_note && (
                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 text-sm text-slate-700">
                  <MapPin className="h-4 w-4 shrink-0 text-emerald-800" aria-hidden="true" />
                  <span>Preferred campus meetup: {product.location_note}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  {listingTypeLabel(product.listing_type)} · {conditionLabel(product.condition)} ·{' '}
                  {formatRelativeTime(product.created_at)}
                </span>
                <span className="font-medium text-slate-800">
                  {productStatusLabel(product.status)}
                </span>
              </div>

              <h1 className="mt-2 font-display text-2xl font-bold text-slate-900">
                {product.title}
              </h1>

              <p className="mt-3 font-mono text-2xl font-bold text-emerald-900 tabular-nums">
                {formatPrice(product.price, product.listing_type, product.rent_period)}
              </p>

              <p className="mt-2 text-xs text-slate-600">
                {product.university?.name ?? 'University Campus'}
              </p>

              {/* Actions */}
              <div className="mt-6 space-y-3">
                {isOwner ? (
                  <div className="space-y-2.5">
                    <Link
                      to={`/dashboard/listings/${product.id}/edit`}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-stone-50"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                      Edit Listing
                    </Link>
                    <div className="grid grid-cols-2 gap-2">
                      {product.status === 'available' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStatusChange('sold')}
                            className="h-10 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white hover:bg-emerald-900"
                          >
                            Mark as Sold
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange('unavailable')}
                            className="h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-stone-50"
                          >
                            Mark Unavailable
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleStatusChange('available')}
                          className="col-span-2 h-10 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white hover:bg-emerald-900"
                        >
                          Mark Available Again
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex gap-2.5">
                      <button
                        type="button"
                        onClick={handleMessageSeller}
                        disabled={startingChat || isSuspended}
                        className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-stone-50 disabled:opacity-60 transition-colors"
                      >
                        <MessageSquare className="h-4 w-4" aria-hidden="true" />
                        {startingChat ? 'Opening...' : 'Message Seller'}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleSave(product.id)}
                        aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                        className={`flex h-11 w-11 items-center justify-center rounded-lg border transition-colors ${
                          saved
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-stone-50'
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    {product.status === 'available' && !isSuspended && (
                      <div className="border-t border-slate-100 pt-4">
                        {existingRequest ? (
                          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              Request pending
                            </div>
                            <p className="mt-1 text-xs text-emerald-800">
                              You already sent a request for this item. Track or cancel it in your
                              dashboard.
                            </p>
                            <Link
                              to="/dashboard/requests"
                              className="mt-2 inline-block text-xs font-semibold text-emerald-900 underline"
                            >
                              View my requests
                            </Link>
                          </div>
                        ) : (
                          <form onSubmit={handleSendRequest} className="space-y-3">
                            <h3 className="text-sm font-semibold text-slate-900">
                              Send Purchase Request
                            </h3>
                            {product.listing_type !== 'free' && (
                              <div>
                                <label
                                  htmlFor="offer-price"
                                  className="block text-xs font-medium text-slate-700"
                                >
                                  Your offer (optional, Rs.)
                                </label>
                                <input
                                  id="offer-price"
                                  type="number"
                                  min={0}
                                  value={offeredPrice}
                                  onChange={(e) => setOfferedPrice(e.target.value)}
                                  placeholder={String(product.price)}
                                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums focus:border-emerald-800 focus:outline-none"
                                />
                              </div>
                            )}
                            <div>
                              <label
                                htmlFor="request-msg"
                                className="block text-xs font-medium text-slate-700"
                              >
                                Note to seller (optional)
                              </label>
                              <textarea
                                id="request-msg"
                                rows={2}
                                value={requestMessage}
                                onChange={(e) => setRequestMessage(e.target.value)}
                                placeholder="Hi! Can we meet near the main library tomorrow?"
                                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:border-emerald-800 focus:outline-none"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={sendingRequest}
                              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 transition-colors"
                            >
                              <Send className="h-4 w-4" aria-hidden="true" />
                              {sendingRequest ? 'Sending...' : 'Send Request'}
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Seller Card */}
            {product.seller && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-3">
                  <Link
                    to={`/profile/${product.seller.id}`}
                    className="flex items-center gap-3 group"
                  >
                    <FallbackImage
                      src={product.seller.avatar_url}
                      alt={product.seller.full_name}
                      className="h-12 w-12 rounded-full object-cover border border-slate-200"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900 group-hover:text-emerald-800">
                          {product.seller.full_name}
                        </span>
                        <VerifiedBadge status={product.seller.verification_status} />
                      </div>
                      <p className="text-xs text-slate-500">
                        {product.seller.department || 'Student'} ·{' '}
                        {product.seller.review_count > 0 ? (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Star
                              className="inline h-3 w-3 fill-amber-400 text-amber-500"
                              aria-hidden="true"
                            />
                            {Number(product.seller.average_rating).toFixed(1)} (
                            {product.seller.review_count})
                          </span>
                        ) : (
                          'No reviews yet'
                        )}
                      </p>
                    </div>
                  </Link>

                  <Link
                    to={`/profile/${product.seller.id}`}
                    className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap"
                  >
                    View profile
                  </Link>
                </div>

                {!isOwner && (
                  <div className="mt-4 border-t border-slate-100 pt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setReportOpen(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-700"
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      Report listing
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="product"
        targetId={product.id}
        targetLabel={product.title}
      />
    </div>
  );
}
