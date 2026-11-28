import { assertSupabaseConfigured, isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import type { WishlistItem } from '@/src/types/database';

export async function fetchWishlistProductIds(userId: string): Promise<Set<string>> {
  if (!isSupabaseConfigured) return new Set();
  const { data, error } = await supabase
    .from('wishlist')
    .select('product_id')
    .eq('user_id', userId);
  if (error) throw error;
  return new Set((data ?? []).map((row) => row.product_id as string));
}

export async function fetchWishlistItems(userId: string): Promise<WishlistItem[]> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('wishlist')
    .select(`
      *,
      product:products(
        *,
        seller:profiles!seller_id(id, full_name, avatar_url, verification_status, average_rating, review_count, department, university_id),
        university:universities!university_id(id, name, short_name, city),
        category:categories!category_id(id, name, slug),
        product_images(id, product_id, storage_path, image_url, display_order, created_at)
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as WishlistItem[];
}

export async function toggleWishlistItem(userId: string, productId: string, currentlySaved: boolean): Promise<boolean> {
  assertSupabaseConfigured();
  if (currentlySaved) {
    const { error } = await supabase
      .from('wishlist')
      .delete()
      .eq('user_id', userId)
      .eq('product_id', productId);
    if (error) throw error;
    return false;
  } else {
    const { error } = await supabase
      .from('wishlist')
      .insert({ user_id: userId, product_id: productId });
    if (error) throw error;
    return true;
  }
}
