import React, { useState } from 'react';
import { Star, X } from 'lucide-react';
import { reviewSchema } from '@/src/lib/validation';
import { createReview } from '@/src/services/reviewService';
import { useToast } from '@/src/context/ToastContext';
import { getFriendlyErrorMessage } from '@/src/utils/errors';

interface ReviewModalProps {
  open: boolean;
  onClose: () => void;
  reviewerId: string;
  sellerId: string;
  sellerName: string;
  productId: string;
  productTitle: string;
  purchaseRequestId: string;
  onSubmitted: () => void;
}

export function ReviewModal({
  open,
  onClose,
  reviewerId,
  sellerId,
  sellerName,
  productId,
  productTitle,
  purchaseRequestId,
  onSubmitted,
}: ReviewModalProps) {
  const { showToast } = useToast();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = reviewSchema.safeParse({ rating, comment });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid review');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await createReview({
        reviewerId,
        sellerId,
        productId,
        purchaseRequestId,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
      });
      showToast('success', 'Review published', 'Thank you for helping keep CampusTrade trusted.');
      setComment('');
      onSubmitted();
      onClose();
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="review-modal-title" className="text-lg font-semibold text-slate-900">
              Rate {sellerName}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 truncate max-w-[300px]">
              For: {productTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <span className="block text-sm font-medium text-slate-800">Rating</span>
            <div className="mt-2 flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} out of 5 stars`}
                  className="rounded-lg p-1.5 hover:bg-stone-100 transition-colors"
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating
                        ? 'fill-amber-400 text-amber-500'
                        : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 text-sm font-medium text-slate-700 tabular-nums">
                {rating} / 5
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="review-comment" className="block text-sm font-medium text-slate-800">
              Your review
            </label>
            <textarea
              id="review-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was communication, item condition, and campus meetup?"
              className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-800 focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-700">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-900 disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
