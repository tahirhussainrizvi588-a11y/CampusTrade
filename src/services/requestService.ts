import { assertSupabaseConfigured, supabase } from '@/src/lib/supabase';
import type { PurchaseRequest, PurchaseRequestStatus } from '@/src/types/database';

const REQUEST_SELECT = `
  *,
  product:products(id, title, price, listing_type, status, product_images(id, product_id, storage_path, image_url, display_order, created_at)),
  buyer:profiles!buyer_id(id, full_name, avatar_url, verification_status, department),
  seller:profiles!seller_id(id, full_name, avatar_url, verification_status, department)
`;

export async function createPurchaseRequest(payload: {
  productId: string;
  buyerId: string;
  sellerId: string;
  message: string;
  offeredPrice?: number | null;
}): Promise<PurchaseRequest> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('purchase_requests')
    .insert({
      product_id: payload.productId,
      buyer_id: payload.buyerId,
      seller_id: payload.sellerId,
      message: payload.message.trim(),
      offered_price: payload.offeredPrice ?? null,
    })
    .select(REQUEST_SELECT)
    .single();
  if (error) throw error;
  return data as PurchaseRequest;
}

export async function fetchPendingRequestForProduct(
  productId: string,
  buyerId: string
): Promise<PurchaseRequest | null> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('purchase_requests')
    .select('*')
    .eq('product_id', productId)
    .eq('buyer_id', buyerId)
    .eq('status', 'pending')
    .maybeSingle();
  if (error) throw error;
  return data as PurchaseRequest | null;
}

export async function fetchSentRequests(buyerId: string): Promise<PurchaseRequest[]> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('purchase_requests')
    .select(REQUEST_SELECT)
    .eq('buyer_id', buyerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as PurchaseRequest[];
}

export async function fetchReceivedRequests(sellerId: string): Promise<PurchaseRequest[]> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('purchase_requests')
    .select(REQUEST_SELECT)
    .eq('seller_id', sellerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as PurchaseRequest[];
}

export async function updatePurchaseRequestStatus(
  requestId: string,
  status: Extract<PurchaseRequestStatus, 'accepted' | 'rejected' | 'cancelled'>
): Promise<void> {
  assertSupabaseConfigured();
  const { error } = await supabase
    .from('purchase_requests')
    .update({ status })
    .eq('id', requestId);
  if (error) throw error;
}
