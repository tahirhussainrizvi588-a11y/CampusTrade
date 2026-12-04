-- ============================================================================
-- CampusTrade — Consolidated Complete PostgreSQL Setup & Migration Script
-- Target: Supabase PostgreSQL (Auth, Public Schema, RLS, Storage, Realtime)
-- Developers: Tahir Hussain Rizvi & Samiullah
-- Safe to run on a fresh OR partially initialized database (idempotent).
-- Never drops tables or deletes existing user/listing data.
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Utility Trigger Functions
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. Core Tables & Safe Schema Upgrades
-- ============================================================================

-- 3.1 Universities
CREATE TABLE IF NOT EXISTS public.universities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  short_name text NOT NULL,
  city text NOT NULL,
  domain text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT universities_name_len CHECK (char_length(trim(name)) BETWEEN 2 AND 160),
  CONSTRAINT universities_short_name_len CHECK (char_length(trim(short_name)) BETWEEN 2 AND 32),
  CONSTRAINT universities_city_len CHECK (char_length(trim(city)) BETWEEN 2 AND 80)
);

ALTER TABLE public.universities ADD COLUMN IF NOT EXISTS domain text;
ALTER TABLE public.universities ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.universities ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT timezone('utc', now());
ALTER TABLE public.universities ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT timezone('utc', now());

-- 3.2 Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT 'Package',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT categories_name_len CHECK (char_length(trim(name)) BETWEEN 2 AND 80),
  CONSTRAINT categories_slug_len CHECK (char_length(trim(slug)) BETWEEN 2 AND 80)
);

ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS icon text NOT NULL DEFAULT 'Package';
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT timezone('utc', now());
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT timezone('utc', now());

-- 3.3 Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  university_id uuid REFERENCES public.universities(id) ON DELETE SET NULL,
  department text NOT NULL DEFAULT '',
  registration_number text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  phone text,
  avatar_url text,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  is_suspended boolean NOT NULL DEFAULT false,
  average_rating numeric(3,2) NOT NULL DEFAULT 0.00 CHECK (average_rating >= 0 AND average_rating <= 5),
  review_count integer NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT profiles_full_name_len CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),
  CONSTRAINT profiles_department_len CHECK (char_length(department) <= 120),
  CONSTRAINT profiles_reg_no_len CHECK (char_length(registration_number) <= 80),
  CONSTRAINT profiles_bio_len CHECK (char_length(bio) <= 600)
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS university_id uuid REFERENCES public.universities(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS department text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS registration_number text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'student';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'pending';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS average_rating numeric(3,2) NOT NULL DEFAULT 0.00;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS review_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT timezone('utc', now());
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT timezone('utc', now());

-- 3.4 Products
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  title text NOT NULL,
  description text NOT NULL,
  listing_type text NOT NULL CHECK (listing_type IN ('sale', 'rent', 'exchange', 'free')),
  condition text NOT NULL CHECK (condition IN ('new', 'like_new', 'good', 'fair', 'poor')),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'sold', 'unavailable', 'removed')),
  price numeric(12,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  rent_period text CHECK (rent_period IN ('day', 'week', 'month', 'semester') OR rent_period IS NULL),
  exchange_for text,
  location_note text,
  is_featured boolean NOT NULL DEFAULT false,
  views_count integer NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT products_title_len CHECK (char_length(trim(title)) BETWEEN 3 AND 140),
  CONSTRAINT products_description_len CHECK (char_length(trim(description)) BETWEEN 10 AND 3000),
  CONSTRAINT products_free_price_zero CHECK (listing_type <> 'free' OR price = 0),
  CONSTRAINT products_exchange_for_len CHECK (exchange_for IS NULL OR char_length(exchange_for) <= 200),
  CONSTRAINT products_location_note_len CHECK (location_note IS NULL OR char_length(location_note) <= 160)
);

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS rent_period text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS exchange_for text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS location_note text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS views_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT timezone('utc', now());
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT timezone('utc', now());

-- 3.5 Product Images
CREATE TABLE IF NOT EXISTS public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  image_url text NOT NULL,
  display_order integer NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 3.6 Wishlist
CREATE TABLE IF NOT EXISTS public.wishlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT wishlist_user_product_unique UNIQUE (user_id, product_id)
);

-- 3.7 Purchase Requests
CREATE TABLE IF NOT EXISTS public.purchase_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text NOT NULL DEFAULT '' CHECK (char_length(message) <= 1000),
  offered_price numeric(12,2) CHECK (offered_price IS NULL OR offered_price >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT purchase_requests_no_self CHECK (buyer_id <> seller_id)
);

-- 3.8 Conversations
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_message_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  last_message_preview text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT conversations_no_self CHECK (buyer_id <> seller_id)
);

-- 3.9 Messages
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 2000),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 3.10 Reviews
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  purchase_request_id uuid REFERENCES public.purchase_requests(id) ON DELETE SET NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '' CHECK (char_length(comment) <= 1000),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT reviews_no_self CHECK (reviewer_id <> seller_id),
  CONSTRAINT reviews_unique_per_tx UNIQUE (reviewer_id, seller_id, product_id)
);

ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS purchase_request_id uuid REFERENCES public.purchase_requests(id) ON DELETE SET NULL;

-- 3.11 Reports
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('product', 'user')),
  target_product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  target_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 120),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 1500),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  admin_notes text,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT reports_target_consistent CHECK (
    (target_type = 'product' AND target_product_id IS NOT NULL)
    OR
    (target_type = 'user' AND target_user_id IS NOT NULL)
  )
);

ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS admin_notes text;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS resolved_at timestamptz;

-- 3.12 Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('purchase_request', 'message', 'listing_status', 'verification_status', 'admin_action', 'review')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 500),
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 3.13 Admin Activity Logs
CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (char_length(trim(action)) BETWEEN 2 AND 120),
  target_type text NOT NULL CHECK (char_length(trim(target_type)) BETWEEN 2 AND 60),
  target_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.admin_activity_logs ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}'::jsonb;

-- ============================================================================
-- 4. Indexes & Unique Constraints
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_universities_active_name ON public.universities(is_active, name);
CREATE INDEX IF NOT EXISTS idx_categories_active_sort ON public.categories(is_active, sort_order, name);

CREATE INDEX IF NOT EXISTS idx_profiles_university_id ON public.profiles(university_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_verification_status ON public.profiles(verification_status);

CREATE INDEX IF NOT EXISTS idx_products_seller_id ON public.products(seller_id);
CREATE INDEX IF NOT EXISTS idx_products_university_id ON public.products(university_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_products_listing_type ON public.products(listing_type);
CREATE INDEX IF NOT EXISTS idx_products_created_at_desc ON public.products(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_price ON public.products(price);
CREATE INDEX IF NOT EXISTS idx_products_search_fts ON public.products USING gin (to_tsvector('english', title || ' ' || description));

CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON public.product_images(product_id, display_order);

CREATE INDEX IF NOT EXISTS idx_wishlist_user_id ON public.wishlist(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_product_id ON public.wishlist(product_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_purchase_requests_one_active_per_buyer_product
  ON public.purchase_requests(buyer_id, product_id)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_purchase_requests_buyer_id ON public.purchase_requests(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_requests_seller_id ON public.purchase_requests(seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_requests_product_id ON public.purchase_requests(product_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_conversations_unique_thread
  ON public.conversations (buyer_id, seller_id, COALESCE(product_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX IF NOT EXISTS idx_conversations_buyer_id ON public.conversations(buyer_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_seller_id ON public.conversations(seller_id, last_message_at DESC);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON public.messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_messages_unread ON public.messages(conversation_id, is_read) WHERE is_read = false;

CREATE INDEX IF NOT EXISTS idx_reviews_seller_id ON public.reviews(seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON public.reviews(product_id);

CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_logs_created_at ON public.admin_activity_logs(created_at DESC);

-- ============================================================================
-- 5. Security & Domain Helper Functions
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_suspended = false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_not_suspended()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND is_suspended = false
  );
$$;

-- Safe profile creation from auth.users metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_university_id uuid;
  v_raw_uni text;
  v_full_name text;
BEGIN
  v_raw_uni := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'university_id', '')), '');
  IF v_raw_uni ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    SELECT id INTO v_university_id
    FROM public.universities
    WHERE id = v_raw_uni::uuid
      AND is_active = true;
  ELSE
    v_university_id := NULL;
  END IF;

  v_full_name := COALESCE(
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), ''),
    split_part(COALESCE(NEW.email, 'Student'), '@', 1)
  );

  IF char_length(v_full_name) < 2 THEN
    v_full_name := 'Student User';
  END IF;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    university_id,
    department,
    registration_number
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    left(v_full_name, 120),
    v_university_id,
    left(trim(COALESCE(NEW.raw_user_meta_data ->> 'department', '')), 120),
    left(trim(COALESCE(NEW.raw_user_meta_data ->> 'registration_number', '')), 80)
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        university_id = COALESCE(public.profiles.university_id, EXCLUDED.university_id);

  RETURN NEW;
END;
$$;

-- Keep profiles.email in sync with auth.users.email
CREATE OR REPLACE FUNCTION public.handle_user_email_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    UPDATE public.profiles
    SET email = COALESCE(NEW.email, ''),
        updated_at = timezone('utc', now())
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

-- Guard sensitive profile columns from non-admin modification (students cannot self-verify or self-promote)
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
       OR NEW.is_suspended IS DISTINCT FROM OLD.is_suspended
       OR NEW.average_rating IS DISTINCT FROM OLD.average_rating
       OR NEW.review_count IS DISTINCT FROM OLD.review_count
       OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Insufficient privileges to modify protected profile fields';
    END IF;
  ELSE
    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (
        NEW.id,
        'verification_status',
        CASE NEW.verification_status
          WHEN 'verified' THEN 'Student account verified'
          WHEN 'rejected' THEN 'Verification request declined'
          ELSE 'Verification status updated'
        END,
        CASE NEW.verification_status
          WHEN 'verified' THEN 'Your student profile now displays the verified campus badge.'
          WHEN 'rejected' THEN 'Please review your university details and registration number in Profile Settings.'
          ELSE 'Your verification status is now ' || NEW.verification_status || '.'
        END,
        '/dashboard/profile'
      );
    END IF;

    IF NEW.is_suspended IS DISTINCT FROM OLD.is_suspended THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (
        NEW.id,
        'admin_action',
        CASE WHEN NEW.is_suspended THEN 'Account suspended' ELSE 'Account restored' END,
        CASE WHEN NEW.is_suspended
          THEN 'Your CampusTrade account has been suspended by an administrator.'
          ELSE 'Your CampusTrade account access has been restored.'
        END,
        '/dashboard'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Prevent participants from editing message text or sender when marking messages read
CREATE OR REPLACE FUNCTION public.guard_message_read_only_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
     OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
     OR NEW.content IS DISTINCT FROM OLD.content
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Messages are immutable; only read status can be updated';
  END IF;

  RETURN NEW;
END;
$$;

-- Validate and prepare purchase requests server-side
CREATE OR REPLACE FUNCTION public.validate_purchase_request_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_seller_id uuid;
  v_status text;
  v_title text;
  v_buyer_name text;
BEGIN
  SELECT seller_id, status, title INTO v_seller_id, v_status, v_title
  FROM public.products
  WHERE id = NEW.product_id;

  IF v_seller_id IS NULL THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  IF v_status <> 'available' THEN
    RAISE EXCEPTION 'This listing is no longer available for requests';
  END IF;

  IF v_seller_id = NEW.buyer_id THEN
    RAISE EXCEPTION 'You cannot send a purchase request for your own listing';
  END IF;

  NEW.seller_id := v_seller_id;
  NEW.status := 'pending';

  SELECT full_name INTO v_buyer_name FROM public.profiles WHERE id = NEW.buyer_id;

  INSERT INTO public.notifications (user_id, type, title, body, link)
  VALUES (
    v_seller_id,
    'purchase_request',
    'New request for ' || left(v_title, 70),
    COALESCE(v_buyer_name, 'A student') || ' sent a purchase request.',
    '/dashboard/requests'
  );

  RETURN NEW;
END;
$$;

-- Enforce valid purchase request status transitions and notify the other party
CREATE OR REPLACE FUNCTION public.handle_purchase_request_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_title text;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status <> 'pending' AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Only pending requests can change status';
    END IF;

    IF NOT public.is_admin() THEN
      IF auth.uid() = OLD.seller_id AND NEW.status NOT IN ('accepted', 'rejected') THEN
        RAISE EXCEPTION 'Sellers can only accept or reject pending requests';
      END IF;
      IF auth.uid() = OLD.buyer_id AND NEW.status <> 'cancelled' THEN
        RAISE EXCEPTION 'Buyers can only cancel their own pending requests';
      END IF;
    END IF;

    SELECT title INTO v_title FROM public.products WHERE id = NEW.product_id;

    IF NEW.status IN ('accepted', 'rejected') THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (
        NEW.buyer_id,
        'purchase_request',
        'Request ' || NEW.status || ': ' || left(COALESCE(v_title, 'Listing'), 70),
        CASE NEW.status
          WHEN 'accepted' THEN 'The seller accepted your request. Coordinate pickup via messages.'
          ELSE 'The seller declined your purchase request.'
        END,
        '/dashboard/requests'
      );
    ELSIF NEW.status = 'cancelled' THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (
        NEW.seller_id,
        'purchase_request',
        'Request cancelled: ' || left(COALESCE(v_title, 'Listing'), 70),
        'The buyer cancelled their pending purchase request.',
        '/dashboard/requests'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Notify seller when product status is changed by admin
CREATE OR REPLACE FUNCTION public.handle_product_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND auth.uid() IS DISTINCT FROM NEW.seller_id THEN
    INSERT INTO public.notifications (user_id, type, title, body, link)
    VALUES (
      NEW.seller_id,
      'listing_status',
      'Listing status updated: ' || left(NEW.title, 70),
      'Your listing status changed to ' || NEW.status || '.',
      '/dashboard/listings'
    );
  END IF;
  RETURN NEW;
END;
$$;

-- Update conversation preview & notify recipient on new message
CREATE OR REPLACE FUNCTION public.handle_new_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_buyer_id uuid;
  v_seller_id uuid;
  v_recipient_id uuid;
  v_sender_name text;
BEGIN
  SELECT buyer_id, seller_id INTO v_buyer_id, v_seller_id
  FROM public.conversations
  WHERE id = NEW.conversation_id;

  UPDATE public.conversations
  SET last_message_at = NEW.created_at,
      last_message_preview = left(NEW.content, 120),
      updated_at = timezone('utc', now())
  WHERE id = NEW.conversation_id;

  IF NEW.sender_id = v_buyer_id THEN
    v_recipient_id := v_seller_id;
  ELSE
    v_recipient_id := v_buyer_id;
  END IF;

  SELECT full_name INTO v_sender_name FROM public.profiles WHERE id = NEW.sender_id;

  IF v_recipient_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, title, body, link)
    VALUES (
      v_recipient_id,
      'message',
      'New message from ' || COALESCE(v_sender_name, 'CampusTrade User'),
      left(NEW.content, 140),
      '/dashboard/messages?conversation=' || NEW.conversation_id::text
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Recalculate seller average_rating and review_count
CREATE OR REPLACE FUNCTION public.recalculate_seller_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_seller_id uuid;
BEGIN
  v_seller_id := COALESCE(NEW.seller_id, OLD.seller_id);

  UPDATE public.profiles p
  SET average_rating = COALESCE((
        SELECT round(avg(r.rating)::numeric, 2)
        FROM public.reviews r
        WHERE r.seller_id = v_seller_id
      ), 0.00),
      review_count = (
        SELECT count(*)::integer
        FROM public.reviews r
        WHERE r.seller_id = v_seller_id
      ),
      updated_at = timezone('utc', now())
  WHERE p.id = v_seller_id;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications (user_id, type, title, body, link)
    VALUES (
      NEW.seller_id,
      'review',
      'You received a ' || NEW.rating || '-star review',
      COALESCE(NULLIF(left(NEW.comment, 140), ''), 'A buyer rated your recent campus transaction.'),
      '/profile/' || NEW.seller_id::text
    );
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Safe view counter increment RPC
CREATE OR REPLACE FUNCTION public.increment_product_views(p_product_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.products
  SET views_count = views_count + 1
  WHERE id = p_product_id AND status = 'available';
END;
$$;

-- ============================================================================
-- 6. Triggers (Idempotent drop-if-exists before create)
-- ============================================================================

DROP TRIGGER IF EXISTS trg_universities_updated_at ON public.universities;
CREATE TRIGGER trg_universities_updated_at BEFORE UPDATE ON public.universities
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON public.categories
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_guard_sensitive ON public.profiles;
CREATE TRIGGER trg_profiles_guard_sensitive BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_fields();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_products_status_notify ON public.products;
CREATE TRIGGER trg_products_status_notify AFTER UPDATE OF status ON public.products
FOR EACH ROW EXECUTE FUNCTION public.handle_product_status_change();

DROP TRIGGER IF EXISTS trg_purchase_requests_updated_at ON public.purchase_requests;
CREATE TRIGGER trg_purchase_requests_updated_at BEFORE UPDATE ON public.purchase_requests
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_purchase_requests_validate_insert ON public.purchase_requests;
CREATE TRIGGER trg_purchase_requests_validate_insert BEFORE INSERT ON public.purchase_requests
FOR EACH ROW EXECUTE FUNCTION public.validate_purchase_request_insert();

DROP TRIGGER IF EXISTS trg_purchase_requests_handle_update ON public.purchase_requests;
CREATE TRIGGER trg_purchase_requests_handle_update AFTER UPDATE OF status ON public.purchase_requests
FOR EACH ROW EXECUTE FUNCTION public.handle_purchase_request_update();

DROP TRIGGER IF EXISTS trg_conversations_updated_at ON public.conversations;
CREATE TRIGGER trg_conversations_updated_at BEFORE UPDATE ON public.conversations
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_messages_after_insert ON public.messages;
CREATE TRIGGER trg_messages_after_insert AFTER INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.handle_new_message();

DROP TRIGGER IF EXISTS trg_messages_guard_update ON public.messages;
CREATE TRIGGER trg_messages_guard_update BEFORE UPDATE ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.guard_message_read_only_update();

DROP TRIGGER IF EXISTS trg_reviews_updated_at ON public.reviews;
CREATE TRIGGER trg_reviews_updated_at BEFORE UPDATE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_reviews_recalc ON public.reviews;
CREATE TRIGGER trg_reviews_recalc AFTER INSERT OR UPDATE OR DELETE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.recalculate_seller_rating();

DROP TRIGGER IF EXISTS trg_reports_updated_at ON public.reports;
CREATE TRIGGER trg_reports_updated_at BEFORE UPDATE ON public.reports
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Auth user triggers
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS on_auth_user_email_updated ON auth.users;
CREATE TRIGGER on_auth_user_email_updated
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_user_email_sync();

-- ============================================================================
-- 7. Role Grants & Row Level Security (RLS) Policies
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.universities, public.categories, public.profiles, public.products, public.product_images, public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.universities, public.categories, public.profiles, public.products, public.product_images, public.wishlist, public.purchase_requests, public.conversations, public.messages, public.reviews, public.reports, public.notifications, public.admin_activity_logs TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_product_views(uuid) TO anon, authenticated;

ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

-- Universities Policies
DROP POLICY IF EXISTS "universities_public_read" ON public.universities;
CREATE POLICY "universities_public_read" ON public.universities
  FOR SELECT USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "universities_admin_all" ON public.universities;
CREATE POLICY "universities_admin_all" ON public.universities
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Categories Policies
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "categories_admin_all" ON public.categories;
CREATE POLICY "categories_admin_all" ON public.categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Profiles Policies (students cannot insert/update protected role or verification fields)
DROP POLICY IF EXISTS "profiles_public_read" ON public.profiles;
CREATE POLICY "profiles_public_read" ON public.profiles
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "profiles_self_insert" ON public.profiles;
CREATE POLICY "profiles_self_insert" ON public.profiles
  FOR INSERT WITH CHECK (
    auth.uid() = id
    AND role = 'student'
    AND verification_status = 'pending'
    AND is_suspended = false
  );

DROP POLICY IF EXISTS "profiles_self_update" ON public.profiles;
CREATE POLICY "profiles_self_update" ON public.profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_admin_update" ON public.profiles;
CREATE POLICY "profiles_admin_update" ON public.profiles
  FOR UPDATE USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Products Policies
DROP POLICY IF EXISTS "products_public_read" ON public.products;
CREATE POLICY "products_public_read" ON public.products
  FOR SELECT USING (
    status <> 'removed'
    OR seller_id = auth.uid()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "products_owner_insert" ON public.products;
CREATE POLICY "products_owner_insert" ON public.products
  FOR INSERT WITH CHECK (
    auth.uid() = seller_id
    AND public.is_not_suspended()
  );

DROP POLICY IF EXISTS "products_owner_update" ON public.products;
CREATE POLICY "products_owner_update" ON public.products
  FOR UPDATE USING (
    (auth.uid() = seller_id AND public.is_not_suspended())
    OR public.is_admin()
  )
  WITH CHECK (
    (auth.uid() = seller_id AND public.is_not_suspended())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "products_owner_delete" ON public.products;
CREATE POLICY "products_owner_delete" ON public.products
  FOR DELETE USING (
    (auth.uid() = seller_id AND public.is_not_suspended())
    OR public.is_admin()
  );

-- Product Images Policies
DROP POLICY IF EXISTS "product_images_public_read" ON public.product_images;
CREATE POLICY "product_images_public_read" ON public.product_images
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id
        AND (p.status <> 'removed' OR p.seller_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "product_images_owner_insert" ON public.product_images;
CREATE POLICY "product_images_owner_insert" ON public.product_images
  FOR INSERT WITH CHECK (
    public.is_not_suspended()
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id
        AND p.seller_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "product_images_owner_delete" ON public.product_images;
CREATE POLICY "product_images_owner_delete" ON public.product_images
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id
        AND (p.seller_id = auth.uid() OR public.is_admin())
    )
  );

-- Wishlist Policies (Owner only)
DROP POLICY IF EXISTS "wishlist_owner_all" ON public.wishlist;
CREATE POLICY "wishlist_owner_all" ON public.wishlist
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.is_not_suspended());

-- Purchase Requests Policies
DROP POLICY IF EXISTS "purchase_requests_participants_read" ON public.purchase_requests;
CREATE POLICY "purchase_requests_participants_read" ON public.purchase_requests
  FOR SELECT USING (
    auth.uid() = buyer_id
    OR auth.uid() = seller_id
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "purchase_requests_buyer_insert" ON public.purchase_requests;
CREATE POLICY "purchase_requests_buyer_insert" ON public.purchase_requests
  FOR INSERT WITH CHECK (
    auth.uid() = buyer_id
    AND buyer_id <> seller_id
    AND public.is_not_suspended()
  );

DROP POLICY IF EXISTS "purchase_requests_participants_update" ON public.purchase_requests;
CREATE POLICY "purchase_requests_participants_update" ON public.purchase_requests
  FOR UPDATE USING (
    (auth.uid() = buyer_id AND public.is_not_suspended())
    OR (auth.uid() = seller_id AND public.is_not_suspended())
    OR public.is_admin()
  )
  WITH CHECK (
    (auth.uid() = buyer_id AND status = 'cancelled')
    OR (auth.uid() = seller_id AND status IN ('accepted', 'rejected'))
    OR public.is_admin()
  );

-- Conversations Policies (Participants only)
DROP POLICY IF EXISTS "conversations_participants_read" ON public.conversations;
CREATE POLICY "conversations_participants_read" ON public.conversations
  FOR SELECT USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

DROP POLICY IF EXISTS "conversations_participants_insert" ON public.conversations;
CREATE POLICY "conversations_participants_insert" ON public.conversations
  FOR INSERT WITH CHECK (
    auth.uid() = buyer_id
    AND buyer_id <> seller_id
    AND public.is_not_suspended()
  );

DROP POLICY IF EXISTS "conversations_participants_update" ON public.conversations;
CREATE POLICY "conversations_participants_update" ON public.conversations
  FOR UPDATE USING (auth.uid() = buyer_id OR auth.uid() = seller_id)
  WITH CHECK (auth.uid() = buyer_id OR auth.uid() = seller_id);

-- Messages Policies (Participants only)
DROP POLICY IF EXISTS "messages_participants_read" ON public.messages;
CREATE POLICY "messages_participants_read" ON public.messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "messages_participants_insert" ON public.messages;
CREATE POLICY "messages_participants_insert" ON public.messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id
    AND public.is_not_suspended()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "messages_participants_mark_read" ON public.messages;
CREATE POLICY "messages_participants_mark_read" ON public.messages
  FOR UPDATE USING (
    sender_id <> auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
    )
  )
  WITH CHECK (is_read = true);

-- Reviews Policies
DROP POLICY IF EXISTS "reviews_public_read" ON public.reviews;
CREATE POLICY "reviews_public_read" ON public.reviews
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "reviews_verified_buyer_insert" ON public.reviews;
CREATE POLICY "reviews_verified_buyer_insert" ON public.reviews
  FOR INSERT WITH CHECK (
    auth.uid() = reviewer_id
    AND reviewer_id <> seller_id
    AND public.is_not_suspended()
    AND EXISTS (
      SELECT 1 FROM public.purchase_requests pr
      WHERE pr.product_id = reviews.product_id
        AND pr.buyer_id = auth.uid()
        AND pr.seller_id = reviews.seller_id
        AND pr.status = 'accepted'
    )
  );

-- Reports Policies
DROP POLICY IF EXISTS "reports_user_insert" ON public.reports;
CREATE POLICY "reports_user_insert" ON public.reports
  FOR INSERT WITH CHECK (
    auth.uid() = reporter_id
    AND public.is_not_suspended()
  );

DROP POLICY IF EXISTS "reports_admin_read" ON public.reports;
CREATE POLICY "reports_admin_read" ON public.reports
  FOR SELECT USING (public.is_admin() OR auth.uid() = reporter_id);

DROP POLICY IF EXISTS "reports_admin_update" ON public.reports;
CREATE POLICY "reports_admin_update" ON public.reports
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Notifications Policies (Owner only)
DROP POLICY IF EXISTS "notifications_owner_read" ON public.notifications;
CREATE POLICY "notifications_owner_read" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_owner_update" ON public.notifications;
CREATE POLICY "notifications_owner_update" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Admin Activity Logs Policies (Admin only)
DROP POLICY IF EXISTS "admin_logs_admin_read" ON public.admin_activity_logs;
CREATE POLICY "admin_logs_admin_read" ON public.admin_activity_logs
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "admin_logs_admin_insert" ON public.admin_activity_logs;
CREATE POLICY "admin_logs_admin_insert" ON public.admin_activity_logs
  FOR INSERT WITH CHECK (public.is_admin() AND auth.uid() = admin_id);

-- ============================================================================
-- 8. Storage Buckets & Policies
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "storage_public_read_campus_media" ON storage.objects;
CREATE POLICY "storage_public_read_campus_media"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('product-images', 'avatars'));

DROP POLICY IF EXISTS "storage_auth_upload_own_folder" ON storage.objects;
CREATE POLICY "storage_auth_upload_own_folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_not_suspended()
  );

DROP POLICY IF EXISTS "storage_auth_update_own_folder" ON storage.objects;
CREATE POLICY "storage_auth_update_own_folder"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id IN ('product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "storage_auth_delete_own_folder" ON storage.objects;
CREATE POLICY "storage_auth_delete_own_folder"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('product-images', 'avatars')
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );

-- ============================================================================
-- 9. Realtime Publication
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'conversations') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'purchase_requests') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.purchase_requests;
    END IF;
  END IF;
END $$;

-- ============================================================================
-- 10. Idempotent Seed Data (Categories & Pakistani Universities — No Fake Users)
-- ============================================================================

INSERT INTO public.categories (name, slug, description, icon, sort_order) VALUES
  ('Electronics', 'electronics', 'Laptops, calculators, tablets, headphones, and lab kits', 'Laptop', 1),
  ('Books and Notes', 'books-and-notes', 'Textbooks, past papers, printed slides, and handwritten notes', 'BookOpen', 2),
  ('Clothing', 'clothing', 'University hoodies, lab coats, formal wear, and jackets', 'Shirt', 3),
  ('Furniture', 'furniture', 'Study desks, chairs, bookshelves, and dorm lamps', 'Armchair', 4),
  ('Sports Equipment', 'sports-equipment', 'Cricket gear, badminton rackets, footballs, and gym accessories', 'Trophy', 5),
  ('Accessories', 'accessories', 'Backpacks, watches, laptop sleeves, and stationery', 'Backpack', 6),
  ('Hostel Essentials', 'hostel-essentials', 'Electric kettles, irons, extension cords, and bedding', 'Lamp', 7),
  ('Other', 'other', 'Musical instruments, bicycles, art supplies, and miscellaneous items', 'Package', 8)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.universities (name, short_name, city, domain, is_active) VALUES
  ('National University of Sciences and Technology', 'NUST', 'Islamabad', 'nust.edu.pk', true),
  ('Lahore University of Management Sciences', 'LUMS', 'Lahore', 'lums.edu.pk', true),
  ('FAST National University of Computer and Emerging Sciences', 'FAST-NUCES', 'Islamabad / Lahore / Karachi', 'nu.edu.pk', true),
  ('COMSATS University Islamabad', 'COMSATS', 'Islamabad', 'comsats.edu.pk', true),
  ('University of Engineering and Technology Lahore', 'UET Lahore', 'Lahore', 'uet.edu.pk', true),
  ('Ghulam Ishaq Khan Institute of Engineering Sciences and Technology', 'GIKI', 'Topi, Swabi', 'giki.edu.pk', true),
  ('Institute of Business Administration Karachi', 'IBA Karachi', 'Karachi', 'iba.edu.pk', true),
  ('University of the Punjab', 'PU', 'Lahore', 'pu.edu.pk', true),
  ('Quaid-i-Azam University', 'QAU', 'Islamabad', 'qau.edu.pk', true),
  ('NED University of Engineering and Technology', 'NEDUET', 'Karachi', 'neduet.edu.pk', true),
  ('Bahria University', 'Bahria', 'Islamabad / Karachi / Lahore', 'bahria.edu.pk', true),
  ('Air University', 'AU', 'Islamabad', 'au.edu.pk', true)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 11. Safe Profile Backfill for Any Existing auth.users Without Profile Rows
-- ============================================================================

INSERT INTO public.profiles (
  id,
  email,
  full_name,
  university_id,
  department,
  registration_number
)
SELECT
  u.id,
  COALESCE(u.email, ''),
  left(
    CASE
      WHEN char_length(COALESCE(NULLIF(trim(COALESCE(u.raw_user_meta_data ->> 'full_name', '')), ''), split_part(COALESCE(u.email, 'Student'), '@', 1))) < 2
        THEN 'Student User'
      ELSE COALESCE(NULLIF(trim(COALESCE(u.raw_user_meta_data ->> 'full_name', '')), ''), split_part(COALESCE(u.email, 'Student'), '@', 1))
    END,
    120
  ),
  (
    SELECT uni.id
    FROM public.universities uni
    WHERE (u.raw_user_meta_data ->> 'university_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND uni.id = (u.raw_user_meta_data ->> 'university_id')::uuid
      AND uni.is_active = true
    LIMIT 1
  ),
  left(trim(COALESCE(u.raw_user_meta_data ->> 'department', '')), 120),
  left(trim(COALESCE(u.raw_user_meta_data ->> 'registration_number', '')), 80)
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1 FROM public.profiles p WHERE p.id = u.id
)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 12. Verification Summary
-- ============================================================================

SELECT
  (SELECT count(*) FROM public.universities WHERE is_active = true) AS active_universities,
  (SELECT count(*) FROM public.categories WHERE is_active = true) AS active_categories,
  (SELECT count(*) FROM public.profiles) AS total_profiles,
  (SELECT count(*) FROM storage.buckets WHERE id IN ('product-images', 'avatars')) AS storage_buckets;
