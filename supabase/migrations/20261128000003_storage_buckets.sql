-- ==============================================================================
-- DURUS — NOOR AL-HUDA (دروس — نور الهدى)
-- Migration 003: Storage Buckets & Policies
-- Buckets: lesson-audio, lesson-pdfs, lesson-images
-- ==============================================================================

-- 1. CREATE STORAGE BUCKETS (IF NOT EXISTS)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'lesson-audio',
    'lesson-audio',
    true,
    104857600, -- 100 MB
    ARRAY['audio/mpeg', 'audio/mp3', 'audio/m4a', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav']::text[]
  ),
  (
    'lesson-pdfs',
    'lesson-pdfs',
    true,
    52428800,  -- 50 MB
    ARRAY['application/pdf']::text[]
  ),
  (
    'lesson-images',
    'lesson-images',
    true,
    10485760,  -- 10 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']::text[]
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. STORAGE RLS POLICIES

-- Public Read Access: Anyone can stream/download published lesson media
DROP POLICY IF EXISTS "storage_public_audio_read" ON storage.objects;
CREATE POLICY "storage_public_audio_read" ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id IN ('lesson-audio', 'lesson-pdfs', 'lesson-images'));

-- Admin-Only Write Access: Only verified administrators can upload media
DROP POLICY IF EXISTS "storage_admin_audio_insert" ON storage.objects;
CREATE POLICY "storage_admin_audio_insert" ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('lesson-audio', 'lesson-pdfs', 'lesson-images')
    AND public.is_admin(auth.uid())
  );

DROP POLICY IF EXISTS "storage_admin_audio_update" ON storage.objects;
CREATE POLICY "storage_admin_audio_update" ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('lesson-audio', 'lesson-pdfs', 'lesson-images')
    AND public.is_admin(auth.uid())
  )
  WITH CHECK (
    bucket_id IN ('lesson-audio', 'lesson-pdfs', 'lesson-images')
    AND public.is_admin(auth.uid())
  );

DROP POLICY IF EXISTS "storage_admin_audio_delete" ON storage.objects;
CREATE POLICY "storage_admin_audio_delete" ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('lesson-audio', 'lesson-pdfs', 'lesson-images')
    AND public.is_admin(auth.uid())
  );
