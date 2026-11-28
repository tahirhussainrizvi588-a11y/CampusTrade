-- ============================================================================
-- CampusTrade — Safe Idempotent University Seed & Verification Script
-- Run this in your Supabase SQL Editor if `public.universities` is empty or
-- unauthenticated users cannot read active universities on /signup.
-- Does NOT create or alter table structure (no duplicate table).
-- ============================================================================

-- 1. Ensure anon & authenticated roles can read public.universities (RLS still enforced)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.universities TO anon, authenticated;

-- 2. Ensure public read RLS policy exists for active universities
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "universities_public_read" ON public.universities;
CREATE POLICY "universities_public_read" ON public.universities
  FOR SELECT
  USING (is_active = true OR public.is_admin());

-- 3. Safely seed Pakistani universities (idempotent: skips existing names)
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

-- 4. Verify active university records
SELECT id, short_name, name, city, is_active
FROM public.universities
WHERE is_active = true
ORDER BY name ASC;
