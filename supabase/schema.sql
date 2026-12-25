-- ============================================================================
-- Punjab Lottery Tickets Buy — Supabase Schema, RLS Policies & Storage Bucket
-- Run this script once in your Supabase SQL Editor.
-- ============================================================================

-- 1. Authorized Administrator Mapping Table
-- Links a pre-created Supabase Auth user (auth.users) to their Admin Username.
-- Public sign-ups are NOT granted admin access unless explicitly inserted here.
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Only an authenticated user can read their own admin record; no public writes.
DROP POLICY IF EXISTS "Admins can read own admin record" ON public.admin_users;
CREATE POLICY "Admins can read own admin record"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- 2. Website Settings Table (Helpline Number & Payment QR Code URL)
CREATE TABLE IF NOT EXISTS public.website_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  helpline_number TEXT NOT NULL DEFAULT '0000-000-000',
  payment_qr_image_url TEXT NOT NULL DEFAULT '/payment-qr-placeholder.svg',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed default row if not present
INSERT INTO public.website_settings (id, helpline_number, payment_qr_image_url)
VALUES (1, '0000-000-000', '/payment-qr-placeholder.svg')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.website_settings ENABLE ROW LEVEL SECURITY;

-- Public visitors and admins may read website settings to render the homepage
DROP POLICY IF EXISTS "Public read access to website settings" ON public.website_settings;
CREATE POLICY "Public read access to website settings"
  ON public.website_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Strictly restrict updates to authenticated, authorized administrators only
DROP POLICY IF EXISTS "Authorized admins can update website settings" ON public.website_settings;
CREATE POLICY "Authorized admins can update website settings"
  ON public.website_settings
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE public.admin_users.id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE public.admin_users.id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Authorized admins can insert website settings" ON public.website_settings;
CREATE POLICY "Authorized admins can insert website settings"
  ON public.website_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE public.admin_users.id = auth.uid()
    )
  );

-- 3. Dedicated Storage Bucket for Payment QR Code Images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-qr',
  'payment-qr',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read access so visitors can view the payment QR on the homepage
DROP POLICY IF EXISTS "Public read access to payment QR images" ON storage.objects;
CREATE POLICY "Public read access to payment QR images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'payment-qr');

-- Only authorized administrators may upload, update, or delete QR images
DROP POLICY IF EXISTS "Authorized admins can upload payment QR images" ON storage.objects;
CREATE POLICY "Authorized admins can upload payment QR images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'payment-qr'
    AND EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE public.admin_users.id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Authorized admins can update payment QR images" ON storage.objects;
CREATE POLICY "Authorized admins can update payment QR images"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'payment-qr'
    AND EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE public.admin_users.id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Authorized admins can delete payment QR images" ON storage.objects;
CREATE POLICY "Authorized admins can delete payment QR images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'payment-qr'
    AND EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE public.admin_users.id = auth.uid()
    )
  );

-- ============================================================================
-- 4. Link Your Pre-Created Administrator Account (Controlled Setup)
-- Step A: In Supabase Dashboard -> Authentication -> Users -> Add user
--         Create your admin user with Email + Password (disable public signups).
-- Step B: Run the SQL below replacing the email and desired username:
--
-- INSERT INTO public.admin_users (id, username, email)
-- SELECT id, 'admin', email
-- FROM auth.users
-- WHERE email = 'your-admin-email@example.com'
-- ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username;
-- ============================================================================
