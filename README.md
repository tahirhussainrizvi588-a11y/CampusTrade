# CampusTrade

**Student-to-Student University Marketplace**
Developers: Tahir Hussain Rizvi & Samiullah

CampusTrade lets university students buy, sell, rent, exchange, and give away textbooks, electronics, hostel essentials, and campus gear safely—powered by React, TypeScript, Tailwind CSS, and Supabase (Auth, PostgreSQL, Row Level Security, Storage, and Realtime).

---

## 1. Create a Supabase Project

1. Sign in at [supabase.com](https://supabase.com) and click **New project**.
2. Choose an organization, project name (e.g., `campustrade`), database password, and region.
3. Wait for the database to finish provisioning.

## 2. Run `supabase/schema.sql`

1. Open your Supabase project dashboard and go to **SQL Editor**.
2. Copy the entire contents of `supabase/schema.sql` from this repository.
3. Paste it into a new query and click **Run**.
4. The script is idempotent and sets up:
   - All 13 tables (`universities`, `profiles`, `categories`, `products`, `product_images`, `wishlist`, `purchase_requests`, `conversations`, `messages`, `reviews`, `reports`, `notifications`, `admin_activity_logs`)
   - Indexes, CHECK constraints, and triggers (including automatic profile creation on signup and rating recalculation)
   - Strict Row Level Security (RLS) policies on every table
   - Storage buckets (`product-images` and `avatars`) with 5 MB & JPEG/PNG/WebP policies
   - Realtime publication on `messages`, `conversations`, `notifications`, and `purchase_requests`
   - Seed data for 8 categories and 12 Pakistani universities

## 3. Configure Environment Variables

1. In Supabase, go to **Project Settings → API**.
2. Copy the **Project URL** and the **anon public** key (never use or expose the `service_role` key in the frontend).
3. Create a `.env` file in the project root (do not commit `.env`; `.gitignore` already excludes `.env*`):

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_ID.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
```

## 4. Enable Email Auth & Set Redirect URLs

1. In Supabase, go to **Authentication → Providers → Email** and ensure **Email** is enabled (enable **Confirm email** for production).
2. Go to **Authentication → URL Configuration**:
   - Set **Site URL** to the exact origin where students open the app (for example, your deployed/preview URL or `http://localhost:3000` when running locally). Leaving Site URL as `http://localhost:3000` while using a hosted URL causes `ERR_CONNECTION_REFUSED` if Supabase falls back to Site URL.
   - Under **Redirect URLs**, add your callback route and wildcard for every active origin:
     - `https://YOUR_APP_ORIGIN/auth/callback`
     - `https://YOUR_APP_ORIGIN/**`
     - `http://localhost:3000/auth/callback` (if testing locally)
     - `http://localhost:3000/**` (if testing locally)

## 5. Create Your First Admin User

1. Sign up as a normal student in the running CampusTrade app and confirm your email.
2. Open the Supabase **SQL Editor** and promote your account to admin:

```sql
UPDATE public.profiles
SET role = 'admin',
    verification_status = 'verified'
WHERE email = 'your-admin-email@university.edu.pk';
```

3. Refresh the app—the **Admin** console link will now appear in the navigation bar and `/admin` will be unlocked.

## 6. Run Locally

```bash
npm install
npm run dev
```

The app runs on `http://localhost:3000`.

## 7. Build & Deploy

```bash
npm run build
```

Deploy the generated `dist/` folder to Vercel, Netlify, or Cloudflare Pages. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your hosting provider's environment variables, and ensure SPA fallback routing redirects unknown paths to `index.html`.
