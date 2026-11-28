import { assertSupabaseConfigured, isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import type { Review } from '@/src/types/database';

export async function fetchReviewsForSeller(sellerId: string): Promise<Review[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('reviews')
    .select(`
      *,
      reviewer:profiles!reviewer_id(id, full_name, avatar_url, verification_status),
      product:products!product_id(id, title)
    `)
    .eq('seller_id', sellerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Review[];
}

export async function fetchMyGivenReviewProductIds(reviewerId: string): Promise<Set<string>> {
  if (!isSupabaseConfigured) return new Set();
  const { data, error } = await supabase
    .from('reviews')
    .select('product_id')
    .eq('reviewer_id', reviewerId);
  if (error) throw error;
  return new Set((data ?? []).map((r) => r.product_id as string));
}

export async function createReview(payload: {
  reviewerId: string;
  sellerId: string;
  productId: string;
  purchaseRequestId: string;
  rating: number;
  comment: string;
}): Promise<Review> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('reviews')
    .insert({
      reviewer_id: payload.reviewerId,
      seller_id: payload.sellerId,
      product_id: payload.productId,
      purchase_request_id: payload.purchaseRequestId,
      rating: payload.rating,
      comment: payload.comment.trim(),
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Review;
}
