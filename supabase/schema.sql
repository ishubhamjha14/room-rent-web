-- ==============================================================================
-- Room Rent Management Web Application - Supabase Schema & Storage Setup
-- Run this complete script in your Supabase Project -> SQL Editor
-- ==============================================================================

-- Enable pgcrypto for UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. TENANTS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mobile TEXT NOT NULL UNIQUE CHECK (mobile ~ '^[0-9]{10}$'),
  room_number TEXT NOT NULL,
  monthly_rent NUMERIC(10, 2) NOT NULL CHECK (monthly_rent >= 0),
  joining_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tenants_mobile ON public.tenants (mobile);
CREATE INDEX IF NOT EXISTS idx_tenants_room ON public.tenants (room_number);

-- ------------------------------------------------------------------------------
-- 2. RENT RECORDS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  month TEXT NOT NULL CHECK (month ~ '^[0-9]{4}-[0-9]{2}$'), -- Canonical YYYY-MM format e.g. '2026-12'
  rent_amount NUMERIC(10, 2) NOT NULL CHECK (rent_amount >= 0),
  extra_charges NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (extra_charges >= 0),
  extra_notes TEXT,
  paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  payment_date DATE,
  screenshot_url TEXT,
  status TEXT NOT NULL DEFAULT 'Due' CHECK (status IN ('Due', 'Pending Verification', 'Paid / Verified', 'Rejected')),
  notes TEXT,
  submitted_by TEXT NOT NULL DEFAULT 'tenant' CHECK (submitted_by IN ('tenant', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rent_records_tenant ON public.rent_records (tenant_id);
CREATE INDEX IF NOT EXISTS idx_rent_records_month ON public.rent_records (month);
CREATE INDEX IF NOT EXISTS idx_rent_records_status ON public.rent_records (status);

-- ------------------------------------------------------------------------------
-- 3. SETTINGS TABLE (Singleton Row id = 1)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  property_name TEXT NOT NULL DEFAULT 'PARAS MARKET',
  owner_name TEXT NOT NULL DEFAULT 'Rajesh Sharma',
  upi_id TEXT NOT NULL DEFAULT 'shreeresidency@okaxis',
  qr_code_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.settings (id, property_name, owner_name, upi_id)
VALUES (1, 'PARAS MARKET', 'Rajesh Sharma', 'shreeresidency@okaxis')
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 4. AUTOMATIC UPDATED_AT TRIGGER
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tenants_updated_at ON public.tenants;
CREATE TRIGGER trg_tenants_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_rent_records_updated_at ON public.rent_records;
CREATE TRIGGER trg_rent_records_updated_at
  BEFORE UPDATE ON public.rent_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_settings_updated_at ON public.settings;
CREATE TRIGGER trg_settings_updated_at
  BEFORE UPDATE ON public.settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 5. PUBLIC STORAGE BUCKET: "rent-uploads" (QR Code & Payment Screenshots)
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('rent-uploads', 'rent-uploads', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read rent-uploads" ON storage.objects;
CREATE POLICY "Public read rent-uploads"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'rent-uploads');

DROP POLICY IF EXISTS "Public insert rent-uploads" ON storage.objects;
CREATE POLICY "Public insert rent-uploads"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'rent-uploads');

DROP POLICY IF EXISTS "Public update rent-uploads" ON storage.objects;
CREATE POLICY "Public update rent-uploads"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'rent-uploads');

DROP POLICY IF EXISTS "Public delete rent-uploads" ON storage.objects;
CREATE POLICY "Public delete rent-uploads"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'rent-uploads');

-- ------------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- Note: Admin mutations are authenticated by the Next.js server API using
-- signed HTTP-only cookies. These policies allow the Next.js app (using the
-- Supabase publishable anon key) to read and write tenants, rent_records,
-- and settings cleanly.
-- ------------------------------------------------------------------------------
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- Tenants policies
DROP POLICY IF EXISTS "Allow read tenants" ON public.tenants;
CREATE POLICY "Allow read tenants"
  ON public.tenants FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow insert tenants" ON public.tenants;
CREATE POLICY "Allow insert tenants"
  ON public.tenants FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update tenants" ON public.tenants;
CREATE POLICY "Allow update tenants"
  ON public.tenants FOR UPDATE
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete tenants" ON public.tenants;
CREATE POLICY "Allow delete tenants"
  ON public.tenants FOR DELETE
  USING (true);

-- Rent records policies
DROP POLICY IF EXISTS "Allow read rent_records" ON public.rent_records;
CREATE POLICY "Allow read rent_records"
  ON public.rent_records FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow insert rent_records" ON public.rent_records;
CREATE POLICY "Allow insert rent_records"
  ON public.rent_records FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update rent_records" ON public.rent_records;
CREATE POLICY "Allow update rent_records"
  ON public.rent_records FOR UPDATE
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete rent_records" ON public.rent_records;
CREATE POLICY "Allow delete rent_records"
  ON public.rent_records FOR DELETE
  USING (true);

-- Settings policies
DROP POLICY IF EXISTS "Allow read settings" ON public.settings;
CREATE POLICY "Allow read settings"
  ON public.settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow insert settings" ON public.settings;
CREATE POLICY "Allow insert settings"
  ON public.settings FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update settings" ON public.settings;
CREATE POLICY "Allow update settings"
  ON public.settings FOR UPDATE
  USING (true)
  WITH CHECK (true);
