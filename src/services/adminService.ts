import { assertSupabaseConfigured, supabase } from '@/src/lib/supabase';
import type {
  AdminActivityLog,
  AdminStats,
  Category,
  ProductStatus,
  ProductWithDetails,
  Profile,
  Report,
  ReportStatus,
  University,
  VerificationStatus,
} from '@/src/types/database';

async function logAdminAction(
  adminId: string,
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  const { error } = await supabase.from('admin_activity_logs').insert({
    admin_id: adminId,
    action,
    target_type: targetType,
    target_id: targetId,
    details,
  });
  if (error) throw error;
}

export async function fetchAdminStats(): Promise<AdminStats> {
  assertSupabaseConfigured();
  const [
    studentsRes,
    productsRes,
    activeRes,
    pendingVerifRes,
    reportedProductsRes,
    reportedUsersRes,
  ] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
    supabase.from('products').select('id', { count: 'exact', head: true }),
    supabase.from('products').select('id', { count: 'exact', head: true }).eq('status', 'available'),
    supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('verification_status', 'pending'),
    supabase
      .from('reports')
      .select('id', { count: 'exact', head: true })
      .eq('target_type', 'product')
      .in('status', ['open', 'reviewing']),
    supabase
      .from('reports')
      .select('id', { count: 'exact', head: true })
      .eq('target_type', 'user')
      .in('status', ['open', 'reviewing']),
  ]);

  const firstError =
    studentsRes.error ||
    productsRes.error ||
    activeRes.error ||
    pendingVerifRes.error ||
    reportedProductsRes.error ||
    reportedUsersRes.error;
  if (firstError) throw firstError;

  return {
    totalStudents: studentsRes.count ?? 0,
    totalProducts: productsRes.count ?? 0,
    activeListings: activeRes.count ?? 0,
    pendingVerifications: pendingVerifRes.count ?? 0,
    reportedProducts: reportedProductsRes.count ?? 0,
    reportedUsers: reportedUsersRes.count ?? 0,
  };
}

export async function fetchAllProfilesForAdmin(): Promise<Profile[]> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('profiles')
    .select('*, university:universities(*)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Profile[];
}

export async function adminUpdateVerification(
  adminId: string,
  profileId: string,
  status: VerificationStatus,
  userName: string
): Promise<void> {
  assertSupabaseConfigured();
  const { error } = await supabase
    .from('profiles')
    .update({ verification_status: status })
    .eq('id', profileId);
  if (error) throw error;

  await logAdminAction(adminId, `verification_${status}`, 'profile', profileId, {
    userName,
    verification_status: status,
  });
}

export async function adminToggleSuspension(
  adminId: string,
  profileId: string,
  suspend: boolean,
  userName: string
): Promise<void> {
  assertSupabaseConfigured();
  const { error } = await supabase
    .from('profiles')
    .update({ is_suspended: suspend })
    .eq('id', profileId);
  if (error) throw error;

  await logAdminAction(adminId, suspend ? 'suspend_account' : 'restore_account', 'profile', profileId, {
    userName,
    is_suspended: suspend,
  });
}

export async function fetchAllProductsForAdmin(): Promise<ProductWithDetails[]> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('products')
    .select(`
      *,
      seller:profiles!seller_id(id, full_name, avatar_url, verification_status, average_rating, review_count, department, university_id),
      university:universities!university_id(id, name, short_name, city),
      category:categories!category_id(id, name, slug),
      product_images(id, product_id, storage_path, image_url, display_order, created_at)
    `)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ProductWithDetails[];
}

export async function adminUpdateProductStatus(
  adminId: string,
  productId: string,
  status: ProductStatus,
  title: string
): Promise<void> {
  assertSupabaseConfigured();
  const { error } = await supabase.from('products').update({ status }).eq('id', productId);
  if (error) throw error;

  await logAdminAction(adminId, `listing_status_${status}`, 'product', productId, { title, status });
}

export async function adminToggleFeaturedProduct(
  adminId: string,
  productId: string,
  isFeatured: boolean,
  title: string
): Promise<void> {
  assertSupabaseConfigured();
  const { error } = await supabase
    .from('products')
    .update({ is_featured: isFeatured })
    .eq('id', productId);
  if (error) throw error;

  await logAdminAction(adminId, isFeatured ? 'feature_listing' : 'unfeature_listing', 'product', productId, {
    title,
    is_featured: isFeatured,
  });
}

export async function fetchAllReportsForAdmin(): Promise<Report[]> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('reports')
    .select(`
      *,
      reporter:profiles!reporter_id(id, full_name, email),
      target_product:products!target_product_id(id, title, status),
      target_user:profiles!target_user_id(id, full_name, email, is_suspended)
    `)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Report[];
}

export async function adminResolveReport(
  adminId: string,
  reportId: string,
  status: ReportStatus,
  adminNotes: string
): Promise<void> {
  assertSupabaseConfigured();
  const isFinal = status === 'resolved' || status === 'dismissed';
  const { error } = await supabase
    .from('reports')
    .update({
      status,
      admin_notes: adminNotes.trim() || null,
      resolved_by: isFinal ? adminId : null,
      resolved_at: isFinal ? new Date().toISOString() : null,
    })
    .eq('id', reportId);
  if (error) throw error;

  await logAdminAction(adminId, `report_${status}`, 'report', reportId, {
    status,
    adminNotes: adminNotes.trim(),
  });
}

export async function adminSaveUniversity(
  adminId: string,
  payload: Omit<University, 'id' | 'created_at' | 'updated_at'>,
  existingId?: string
): Promise<University> {
  assertSupabaseConfigured();
  if (existingId) {
    const { data, error } = await supabase
      .from('universities')
      .update({
        name: payload.name.trim(),
        short_name: payload.short_name.trim(),
        city: payload.city.trim(),
        domain: payload.domain?.trim() || null,
        is_active: payload.is_active,
      })
      .eq('id', existingId)
      .select('*')
      .single();
    if (error) throw error;
    await logAdminAction(adminId, 'update_university', 'university', existingId, {
      name: payload.name,
    });
    return data as University;
  }

  const { data, error } = await supabase
    .from('universities')
    .insert({
      name: payload.name.trim(),
      short_name: payload.short_name.trim(),
      city: payload.city.trim(),
      domain: payload.domain?.trim() || null,
      is_active: payload.is_active,
    })
    .select('*')
    .single();
  if (error) throw error;
  await logAdminAction(adminId, 'create_university', 'university', data.id, {
    name: payload.name,
  });
  return data as University;
}

export async function adminDeleteUniversity(
  adminId: string,
  universityId: string,
  name: string
): Promise<void> {
  assertSupabaseConfigured();
  const { error } = await supabase.from('universities').delete().eq('id', universityId);
  if (error) throw error;
  await logAdminAction(adminId, 'delete_university', 'university', universityId, { name });
}

export async function adminSaveCategory(
  adminId: string,
  payload: Omit<Category, 'id' | 'created_at' | 'updated_at'>,
  existingId?: string
): Promise<Category> {
  assertSupabaseConfigured();
  if (existingId) {
    const { data, error } = await supabase
      .from('categories')
      .update({
        name: payload.name.trim(),
        slug: payload.slug.trim(),
        description: payload.description.trim(),
        icon: payload.icon.trim(),
        sort_order: payload.sort_order,
        is_active: payload.is_active,
      })
      .eq('id', existingId)
      .select('*')
      .single();
    if (error) throw error;
    await logAdminAction(adminId, 'update_category', 'category', existingId, { name: payload.name });
    return data as Category;
  }

  const { data, error } = await supabase
    .from('categories')
    .insert({
      name: payload.name.trim(),
      slug: payload.slug.trim(),
      description: payload.description.trim(),
      icon: payload.icon.trim(),
      sort_order: payload.sort_order,
      is_active: payload.is_active,
    })
    .select('*')
    .single();
  if (error) throw error;
  await logAdminAction(adminId, 'create_category', 'category', data.id, { name: payload.name });
  return data as Category;
}

export async function adminDeleteCategory(
  adminId: string,
  categoryId: string,
  name: string
): Promise<void> {
  assertSupabaseConfigured();
  const { error } = await supabase.from('categories').delete().eq('id', categoryId);
  if (error) throw error;
  await logAdminAction(adminId, 'delete_category', 'category', categoryId, { name });
}

export async function fetchAdminActivityLogs(): Promise<AdminActivityLog[]> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('admin_activity_logs')
    .select('*, admin:profiles!admin_id(id, full_name, email)')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as AdminActivityLog[];
}
