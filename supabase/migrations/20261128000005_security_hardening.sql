-- ==============================================================================
-- DURUS — NOOR AL-HUDA (دروس — نور الهدى)
-- Migration 005: Phase 7 Security Hardening
-- 1. Restrict profiles SELECT to authenticated users only (no anon access).
-- 2. Make audio & PDF storage buckets private (public = false) so unpublished
--    draft media cannot be accessed via unauthenticated /object/public/ URLs.
-- 3. Scope storage.objects SELECT RLS to published lesson media OR admin users.
-- ==============================================================================

-- 1. Tighten profiles SELECT policy (remove anon role)
DROP POLICY IF EXISTS "profiles_select_policy" ON public.profiles;
CREATE POLICY "profiles_select_policy" ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid() OR public.is_admin(auth.uid())
  );

-- 2. Harden media buckets against direct unauthenticated draft access
UPDATE storage.buckets
SET public = false
WHERE id IN ('lesson-audio', 'lesson-pdfs', 'lesson-images');

-- 3. Replace overly permissive storage SELECT policy
DROP POLICY IF EXISTS "storage_public_audio_read" ON storage.objects;
CREATE POLICY "storage_published_or_admin_read" ON storage.objects
  FOR SELECT
  TO public
  USING (
    bucket_id IN ('lesson-audio', 'lesson-pdfs', 'lesson-images')
    AND (
      public.is_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.lesson_media lm
        JOIN public.lessons l ON l.id = lm.lesson_id
        WHERE lm.storage_path = storage.objects.name
          AND l.publication_status = 'published'
          AND (l.publication_date IS NULL OR l.publication_date <= now())
      )
    )
  );
