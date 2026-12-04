# CampusTrade

**Student-to-Student University Marketplace**
Developers: Tahir Hussain Rizvi & Samiullah

CampusTrade lets university students buy, sell, rent, exchange, and give away textbooks, electronics, hostel essentials, and campus gear safely—powered by React, TypeScript, Tailwind CSS, and Supabase (Auth, PostgreSQL, Row Level Security, Storage, and Realtime).

---

## 1. Create a Supabase Project

1. Sign in at [supabase.com](https://supabase.com) and click **New project**.
2. Choose an organization, project name (e.g., `campustrade`), database password, and region.
3. Wait for the database to finish provisioning.

## 2. Run `supabase/campustrade_complete_setup.sql`

1. Open your Supabase project dashboard and go to **SQL Editor**.
2. Copy the entire contents of `supabase/campustrade_complete_setup.sql` from this repository (or download it from `/downloads/campustrade_complete_setup.sql` on your running app).
3. Paste it into a new query and click **Run**.
4. The consolidated script is idempotent and sets up:
   - All 13 tables (`universities`, `profiles`, `categories`, `products`, `product_images`, `wishlist`, `purchase_requests`, `conversations`, `messages`, `reviews`, `reports`, `notifications`, `admin_activity_logs`) with safe column upgrade guards
   - Indexes, CHECK constraints, and triggers (automatic profile creation, email sync, message content immutability, view counter, and rating recalculation)
   - Strict Row Level Security (RLS) policies and explicit grants on every table
   - Storage buckets (`product-images` and `avatars`) with 5 MB & JPEG/PNG/WebP policies
   - Realtime publication on `messages`, `conversations`, `notifications`, and `purchase_requests`
   - Seed data for 8 categories and 12 Pakistani universities (and backfills any existing `auth.users` rows missing a profile)

## 3. Configure Environment Variables

1. In Supabase, go to **Project Settings → API Keys** (or **API**).
2. Copy the **Project URL** and the **Publishable key** (legacy `anon public` key is also supported; never use or expose the `service_role` or secret key in the frontend).
3. For local development, create a `.env` file in the project root (never commit `.env`; `.gitignore` already excludes `.env*`). For Google AI Studio deployment, add these in the AI Studio **Secrets / Environment Variables** panel before sharing or deploying:

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_ID.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="YOUR_SUPABASE_PUBLISHABLE_KEY"
```

## 4. Enable Email Auth & Set Redirect URLs

1. In Supabase, go to **Authentication → Providers → Email** and ensure **Email** is enabled (enable **Confirm email** for production).
2. Go to **Authentication → URL Configuration**:
   - **Site URL**: `https://rizvicampustrade.ai.studio`
   - **Redirect URLs** (add each as a separate entry):
     - `https://rizvicampustrade.ai.studio/auth/callback`
     - `https://rizvicampustrade.ai.studio/reset-password`
     - `https://rizvicampustrade.ai.studio/**`
     - `http://localhost:3000/auth/callback`
     - `http://localhost:3000/reset-password`
     - `http://localhost:3000/**`

> Note: CampusTrade uses PKCE (`flowType: 'pkce'`) with persistent browser `localStorage` and a single `/auth/callback` handler. Always open verification and password reset links in the same browser profile on `https://rizvicampustrade.ai.studio` where the request was made.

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
npm run start
```

- **Cloud Run / Node.js hosting (including AI Studio Share/Deploy)**: Runs `server.ts` (`node server.ts`), which serves `dist/` and falls back to `dist/index.html` for all client-side routes (`/auth/callback`, `/reset-password`, `/login`, `/register`, etc.).
- **Static hosting (Vercel, Netlify, Cloudflare Pages)**: Deploy `dist/` with SPA fallback rewrites routing unknown paths to `/index.html`.
- Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in your hosting environment variables.
