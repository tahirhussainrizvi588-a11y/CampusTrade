import { assertSupabaseConfigured, isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { validateImageFile } from '@/src/lib/validation';
import type {
  Category,
  ItemCondition,
  ListingType,
  PaginatedResult,
  ProductFilters,
  ProductImage,
  ProductStatus,
  ProductWithDetails,
  RentPeriod,
  University,
} from '@/src/types/database';

const PRODUCT_SELECT = `
  *,
  seller:profiles!seller_id(id, full_name, avatar_url, verification_status, average_rating, review_count, department, university_id),
  university:universities!university_id(id, name, short_name, city),
  category:categories!category_id(id, name, slug),
  product_images(id, product_id, storage_path, image_url, display_order, created_at)
`;

function normalizeProduct(row: ProductWithDetails): ProductWithDetails {
  const images = [...(row.product_images ?? [])].sort((a, b) => a.display_order - b.display_order);
  return {
    ...row,
    product_images: images,
  };
}

export async function fetchUniversities(includeInactive = false): Promise<University[]> {
  assertSupabaseConfigured();
  let query = supabase
    .from('universities')
    .select('id, name, short_name, city, domain, is_active, created_at, updated_at')
    .order('name', { ascending: true });
  if (!includeInactive) {
    query = query.eq('is_active', true);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as University[];
}

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  if (!isSupabaseConfigured) return [];
  let query = supabase
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (!includeInactive) {
    query = query.eq('is_active', true);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Category[];
}

export async function fetchProducts(
  filters: ProductFilters
): Promise<PaginatedResult<ProductWithDetails>> {
  if (!isSupabaseConfigured) {
    return { data: [], count: 0, page: 1, pageSize: filters.pageSize ?? 12, totalPages: 1 };
  }

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, filters.pageSize ?? 12));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('products')
    .select(PRODUCT_SELECT, { count: 'exact' })
    .eq('status', 'available');

  if (filters.search?.trim()) {
    const term = filters.search.trim().replace(/[%_]/g, '');
    if (term) {
      query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
    }
  }

  if (filters.categoryId) {
    query = query.eq('category_id', filters.categoryId);
  }
  if (filters.universityId) {
    query = query.eq('university_id', filters.universityId);
  }
  if (filters.listingType) {
    query = query.eq('listing_type', filters.listingType);
  }
  if (filters.condition) {
    query = query.eq('condition', filters.condition);
  }
  if (filters.minPrice !== undefined && filters.minPrice !== '') {
    const min = Number(filters.minPrice);
    if (!Number.isNaN(min) && min >= 0) {
      query = query.gte('price', min);
    }
  }
  if (filters.maxPrice !== undefined && filters.maxPrice !== '') {
    const max = Number(filters.maxPrice);
    if (!Number.isNaN(max) && max >= 0) {
      query = query.lte('price', max);
    }
  }

  if (filters.sort === 'price_asc') {
    query = query.order('price', { ascending: true }).order('created_at', { ascending: false });
  } else if (filters.sort === 'price_desc') {
    query = query.order('price', { ascending: false }).order('created_at', { ascending: false });
  } else {
    query = query.order('created_at', { ascending: false });
  }

  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  const totalCount = count ?? 0;
  return {
    data: ((data ?? []) as ProductWithDetails[]).map(normalizeProduct),
    count: totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  };
}

export async function fetchHomepageCollections(userUniversityId?: string | null) {
  if (!isSupabaseConfigured) {
    return {
      featured: [] as ProductWithDetails[],
      latest: [] as ProductWithDetails[],
      fromMyUniversity: [] as ProductWithDetails[],
      recommended: [] as ProductWithDetails[],
    };
  }

  const [featuredRes, latestRes, uniRes, recRes] = await Promise.all([
    supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('status', 'available')
      .eq('is_featured', true)
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('status', 'available')
      .order('created_at', { ascending: false })
      .limit(6),
    userUniversityId
      ? supabase
          .from('products')
          .select(PRODUCT_SELECT)
          .eq('status', 'available')
          .eq('university_id', userUniversityId)
          .order('created_at', { ascending: false })
          .limit(6)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('status', 'available')
      .order('views_count', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  if (featuredRes.error) throw featuredRes.error;
  if (latestRes.error) throw latestRes.error;
  if (uniRes.error) throw uniRes.error;
  if (recRes.error) throw recRes.error;

  return {
    featured: ((featuredRes.data ?? []) as ProductWithDetails[]).map(normalizeProduct),
    latest: ((latestRes.data ?? []) as ProductWithDetails[]).map(normalizeProduct),
    fromMyUniversity: ((uniRes.data ?? []) as ProductWithDetails[]).map(normalizeProduct),
    recommended: ((recRes.data ?? []) as ProductWithDetails[]).map(normalizeProduct),
  };
}

export async function fetchUniversityProducts(
  universityId: string,
  limit = 6
): Promise<ProductWithDetails[]> {
  if (!isSupabaseConfigured || !universityId) return [];
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('status', 'available')
    .eq('university_id', universityId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return ((data ?? []) as ProductWithDetails[]).map(normalizeProduct);
}

export async function fetchSearchSuggestions(term: string): Promise<ProductWithDetails[]> {
  if (!isSupabaseConfigured) return [];
  const clean = term.trim().replace(/[%_]/g, '');
  if (clean.length < 2) return [];

  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('status', 'available')
    .or(`title.ilike.%${clean}%,description.ilike.%${clean}%`)
    .order('created_at', { ascending: false })
    .limit(5);

  if (error) throw error;
  return ((data ?? []) as ProductWithDetails[]).map(normalizeProduct);
}

export async function fetchProductById(productId: string): Promise<ProductWithDetails | null> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('id', productId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return normalizeProduct(data as ProductWithDetails);
}

export async function incrementProductViews(productId: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.rpc('increment_product_views', { p_product_id: productId });
}

export async function fetchSellerProducts(sellerId: string): Promise<ProductWithDetails[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('seller_id', sellerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as ProductWithDetails[]).map(normalizeProduct);
}

export interface ProductWritePayload {
  title: string;
  description: string;
  listingType: ListingType;
  condition: ItemCondition;
  price: number;
  rentPeriod?: RentPeriod | null;
  exchangeFor?: string;
  locationNote?: string;
  categoryId: string;
  universityId: string;
}

async function uploadProductImages(
  userId: string,
  productId: string,
  files: File[],
  startingOrder: number
): Promise<void> {
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const validationErr = validateImageFile(file);
    if (validationErr) throw new Error(validationErr);

    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const storagePath = `${userId}/${productId}/${Date.now()}-${i}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from('product-images')
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type,
      });
    if (uploadErr) throw uploadErr;

    const { data: urlData } = supabase.storage.from('product-images').getPublicUrl(storagePath);

    const { error: insertErr } = await supabase.from('product_images').insert({
      product_id: productId,
      storage_path: storagePath,
      image_url: urlData.publicUrl,
      display_order: startingOrder + i,
    });
    if (insertErr) throw insertErr;
  }
}

export async function createProduct(
  sellerId: string,
  payload: ProductWritePayload,
  imageFiles: File[]
): Promise<ProductWithDetails> {
  assertSupabaseConfigured();
  for (const file of imageFiles) {
    const err = validateImageFile(file);
    if (err) throw new Error(err);
  }

  const { data, error } = await supabase
    .from('products')
    .insert({
      seller_id: sellerId,
      title: payload.title.trim(),
      description: payload.description.trim(),
      listing_type: payload.listingType,
      condition: payload.condition,
      price: payload.listingType === 'free' ? 0 : payload.price,
      rent_period: payload.listingType === 'rent' ? payload.rentPeriod ?? 'week' : null,
      exchange_for: payload.listingType === 'exchange' ? payload.exchangeFor?.trim() || null : null,
      location_note: payload.locationNote?.trim() || null,
      category_id: payload.categoryId,
      university_id: payload.universityId,
      status: 'available',
    })
    .select('id')
    .single();

  if (error) throw error;

  if (imageFiles.length > 0) {
    await uploadProductImages(sellerId, data.id, imageFiles, 0);
  }

  const created = await fetchProductById(data.id);
  if (!created) throw new Error('Listing created but could not be reloaded.');
  return created;
}

export async function updateProduct(
  sellerId: string,
  productId: string,
  payload: ProductWritePayload,
  newFiles: File[],
  existingImageCount: number
): Promise<ProductWithDetails> {
  assertSupabaseConfigured();
  for (const file of newFiles) {
    const err = validateImageFile(file);
    if (err) throw new Error(err);
  }

  const { error } = await supabase
    .from('products')
    .update({
      title: payload.title.trim(),
      description: payload.description.trim(),
      listing_type: payload.listingType,
      condition: payload.condition,
      price: payload.listingType === 'free' ? 0 : payload.price,
      rent_period: payload.listingType === 'rent' ? payload.rentPeriod ?? 'week' : null,
      exchange_for: payload.listingType === 'exchange' ? payload.exchangeFor?.trim() || null : null,
      location_note: payload.locationNote?.trim() || null,
      category_id: payload.categoryId,
      university_id: payload.universityId,
    })
    .eq('id', productId)
    .eq('seller_id', sellerId);

  if (error) throw error;

  if (newFiles.length > 0) {
    await uploadProductImages(sellerId, productId, newFiles, existingImageCount);
  }

  const updated = await fetchProductById(productId);
  if (!updated) throw new Error('Listing updated but could not be reloaded.');
  return updated;
}

export async function updateProductStatus(productId: string, status: ProductStatus): Promise<void> {
  assertSupabaseConfigured();
  const { error } = await supabase.from('products').update({ status }).eq('id', productId);
  if (error) throw error;
}

export async function deleteProduct(productId: string, images: ProductImage[]): Promise<void> {
  assertSupabaseConfigured();
  if (images.length > 0) {
    const paths = images.map((img) => img.storage_path).filter(Boolean);
    if (paths.length > 0) {
      await supabase.storage.from('product-images').remove(paths);
    }
  }
  const { error } = await supabase.from('products').delete().eq('id', productId);
  if (error) throw error;
}

export async function deleteProductImage(image: ProductImage): Promise<void> {
  assertSupabaseConfigured();
  if (image.storage_path) {
    await supabase.storage.from('product-images').remove([image.storage_path]);
  }
  const { error } = await supabase.from('product_images').delete().eq('id', image.id);
  if (error) throw error;
}
