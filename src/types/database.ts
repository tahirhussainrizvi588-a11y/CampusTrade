export type UserRole = 'student' | 'admin';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';
export type ListingType = 'sale' | 'rent' | 'exchange' | 'free';
export type ItemCondition = 'new' | 'like_new' | 'good' | 'fair' | 'poor';
export type ProductStatus = 'available' | 'sold' | 'unavailable' | 'removed';
export type RentPeriod = 'day' | 'week' | 'month' | 'semester';
export type PurchaseRequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';
export type ReportTargetType = 'product' | 'user';
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';
export type NotificationType =
  | 'purchase_request'
  | 'message'
  | 'listing_status'
  | 'verification_status'
  | 'admin_action'
  | 'review';

export interface University {
  id: string;
  name: string;
  short_name: string;
  city: string;
  domain: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  university_id: string | null;
  department: string;
  registration_number: string;
  bio: string;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  verification_status: VerificationStatus;
  is_suspended: boolean;
  average_rating: number;
  review_count: number;
  created_at: string;
  updated_at: string;
  university?: University | null;
}

export interface ProductImage {
  id: string;
  product_id: string;
  storage_path: string;
  image_url: string;
  display_order: number;
  created_at: string;
}

export interface Product {
  id: string;
  seller_id: string;
  university_id: string;
  category_id: string;
  title: string;
  description: string;
  listing_type: ListingType;
  condition: ItemCondition;
  status: ProductStatus;
  price: number;
  rent_period: RentPeriod | null;
  exchange_for: string | null;
  location_note: string | null;
  is_featured: boolean;
  views_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProductWithDetails extends Product {
  seller: Pick<
    Profile,
    'id' | 'full_name' | 'avatar_url' | 'verification_status' | 'average_rating' | 'review_count' | 'department' | 'university_id'
  > | null;
  university: Pick<University, 'id' | 'name' | 'short_name' | 'city'> | null;
  category: Pick<Category, 'id' | 'name' | 'slug'> | null;
  product_images: ProductImage[];
}

export interface WishlistItem {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  product?: ProductWithDetails | null;
}

export interface PurchaseRequest {
  id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  message: string;
  offered_price: number | null;
  status: PurchaseRequestStatus;
  created_at: string;
  updated_at: string;
  product?: Pick<Product, 'id' | 'title' | 'price' | 'listing_type' | 'status'> & {
    product_images?: ProductImage[];
  };
  buyer?: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'verification_status' | 'department'>;
  seller?: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'verification_status' | 'department'>;
}

export interface Conversation {
  id: string;
  product_id: string | null;
  buyer_id: string;
  seller_id: string;
  last_message_at: string;
  last_message_preview: string;
  created_at: string;
  updated_at: string;
  product?: Pick<Product, 'id' | 'title' | 'price' | 'listing_type' | 'status'> & {
    product_images?: ProductImage[];
  } | null;
  buyer?: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'verification_status'>;
  seller?: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'verification_status'>;
  unread_count?: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface Review {
  id: string;
  reviewer_id: string;
  seller_id: string;
  product_id: string;
  purchase_request_id: string | null;
  rating: number;
  comment: string;
  created_at: string;
  updated_at: string;
  reviewer?: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'verification_status'>;
  product?: Pick<Product, 'id' | 'title'>;
}

export interface Report {
  id: string;
  reporter_id: string;
  target_type: ReportTargetType;
  target_product_id: string | null;
  target_user_id: string | null;
  reason: string;
  details: string;
  status: ReportStatus;
  admin_notes: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
  reporter?: Pick<Profile, 'id' | 'full_name' | 'email'>;
  target_product?: Pick<Product, 'id' | 'title' | 'status'> | null;
  target_user?: Pick<Profile, 'id' | 'full_name' | 'email' | 'is_suspended'> | null;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AdminActivityLog {
  id: string;
  admin_id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  admin?: Pick<Profile, 'id' | 'full_name' | 'email'>;
}

export type SortOption = 'newest' | 'price_asc' | 'price_desc';

export interface ProductFilters {
  search?: string;
  categoryId?: string;
  universityId?: string;
  listingType?: ListingType | '';
  condition?: ItemCondition | '';
  minPrice?: string;
  maxPrice?: string;
  sort?: SortOption;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminStats {
  totalStudents: number;
  totalProducts: number;
  activeListings: number;
  pendingVerifications: number;
  reportedProducts: number;
  reportedUsers: number;
}
