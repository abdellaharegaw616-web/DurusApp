-- ==============================================================================
-- DURUS — NOOR AL-HUDA (دروس — نور الهدى)
-- Migration 002: Row Level Security (RLS) & Role-Based Access Control
-- ==============================================================================

-- 1. SECURITY DEFINER HELPER: IS_ADMIN
CREATE OR REPLACE FUNCTION public.is_admin(check_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = COALESCE(check_user_id, auth.uid())
      AND role = 'admin'
  );
$$;

-- 2. PREVENT PRIVILEGE ELEVATION TRIGGER
CREATE OR REPLACE FUNCTION public.prevent_self_role_elevation()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF NOT public.is_admin(auth.uid()) THEN
      RAISE EXCEPTION 'Access denied: Self-assignment of administrative roles is forbidden.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_guard_profile_role ON public.profiles;
CREATE TRIGGER trigger_guard_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_self_role_elevation();

-- 3. ENABLE ROW LEVEL SECURITY ON ALL TABLES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listening_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reading_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.administrative_audit_logs ENABLE ROW LEVEL SECURITY;

-- 4. PROFILES POLICIES
-- Users can read their own profile, administrators can read all profiles
DROP POLICY IF EXISTS "profiles_select_policy" ON public.profiles;
CREATE POLICY "profiles_select_policy" ON public.profiles
  FOR SELECT
  TO authenticated, anon
  USING (
    id = auth.uid() OR public.is_admin(auth.uid())
  );

-- Users can update their own personal info (role elevation is guarded by trigger)
DROP POLICY IF EXISTS "profiles_update_policy" ON public.profiles;
CREATE POLICY "profiles_update_policy" ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.is_admin(auth.uid()))
  WITH CHECK (id = auth.uid() OR public.is_admin(auth.uid()));

-- 5. CATEGORIES POLICIES
-- Public (anonymous + authenticated) can view active categories
DROP POLICY IF EXISTS "categories_public_select" ON public.categories;
CREATE POLICY "categories_public_select" ON public.categories
  FOR SELECT
  TO public
  USING (is_active = true OR public.is_admin(auth.uid()));

-- Only administrators can insert, update, or delete categories
DROP POLICY IF EXISTS "categories_admin_insert" ON public.categories;
CREATE POLICY "categories_admin_insert" ON public.categories
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "categories_admin_update" ON public.categories;
CREATE POLICY "categories_admin_update" ON public.categories
  FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "categories_admin_delete" ON public.categories;
CREATE POLICY "categories_admin_delete" ON public.categories
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- 6. TEACHERS POLICIES
-- Public can view active teachers
DROP POLICY IF EXISTS "teachers_public_select" ON public.teachers;
CREATE POLICY "teachers_public_select" ON public.teachers
  FOR SELECT
  TO public
  USING (is_active = true OR public.is_admin(auth.uid()));

-- Only administrators can manage teachers
DROP POLICY IF EXISTS "teachers_admin_insert" ON public.teachers;
CREATE POLICY "teachers_admin_insert" ON public.teachers
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "teachers_admin_update" ON public.teachers;
CREATE POLICY "teachers_admin_update" ON public.teachers
  FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "teachers_admin_delete" ON public.teachers;
CREATE POLICY "teachers_admin_delete" ON public.teachers
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- 7. LESSONS POLICIES
-- Public can only view published lessons whose publication date is past or present
DROP POLICY IF EXISTS "lessons_public_select" ON public.lessons;
CREATE POLICY "lessons_public_select" ON public.lessons
  FOR SELECT
  TO public
  USING (
    (publication_status = 'published' AND publication_date <= now())
    OR public.is_admin(auth.uid())
  );

-- Only administrators can insert, update, or delete lessons
DROP POLICY IF EXISTS "lessons_admin_insert" ON public.lessons;
CREATE POLICY "lessons_admin_insert" ON public.lessons
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "lessons_admin_update" ON public.lessons;
CREATE POLICY "lessons_admin_update" ON public.lessons
  FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "lessons_admin_delete" ON public.lessons;
CREATE POLICY "lessons_admin_delete" ON public.lessons
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- 8. LESSON MEDIA POLICIES
-- Public can only view media for lessons they have permission to view
DROP POLICY IF EXISTS "lesson_media_public_select" ON public.lesson_media;
CREATE POLICY "lesson_media_public_select" ON public.lesson_media
  FOR SELECT
  TO public
  USING (
    EXISTS (
      SELECT 1 FROM public.lessons l
      WHERE l.id = lesson_media.lesson_id
        AND (
          (l.publication_status = 'published' AND l.publication_date <= now())
          OR public.is_admin(auth.uid())
        )
    )
  );

-- Only administrators can manage lesson media
DROP POLICY IF EXISTS "lesson_media_admin_insert" ON public.lesson_media;
CREATE POLICY "lesson_media_admin_insert" ON public.lesson_media
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "lesson_media_admin_update" ON public.lesson_media;
CREATE POLICY "lesson_media_admin_update" ON public.lesson_media
  FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "lesson_media_admin_delete" ON public.lesson_media;
CREATE POLICY "lesson_media_admin_delete" ON public.lesson_media
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- 9. BOOKMARKS POLICIES (Users manage ONLY their own bookmarks)
DROP POLICY IF EXISTS "bookmarks_select_own" ON public.bookmarks;
CREATE POLICY "bookmarks_select_own" ON public.bookmarks
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "bookmarks_insert_own" ON public.bookmarks;
CREATE POLICY "bookmarks_insert_own" ON public.bookmarks
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "bookmarks_update_own" ON public.bookmarks;
CREATE POLICY "bookmarks_update_own" ON public.bookmarks
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "bookmarks_delete_own" ON public.bookmarks;
CREATE POLICY "bookmarks_delete_own" ON public.bookmarks
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- 10. LISTENING PROGRESS POLICIES (Users manage ONLY their own progress)
DROP POLICY IF EXISTS "listening_progress_select_own" ON public.listening_progress;
CREATE POLICY "listening_progress_select_own" ON public.listening_progress
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "listening_progress_insert_own" ON public.listening_progress;
CREATE POLICY "listening_progress_insert_own" ON public.listening_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "listening_progress_update_own" ON public.listening_progress;
CREATE POLICY "listening_progress_update_own" ON public.listening_progress
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "listening_progress_delete_own" ON public.listening_progress;
CREATE POLICY "listening_progress_delete_own" ON public.listening_progress
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- 11. READING PROGRESS POLICIES (Users manage ONLY their own progress)
DROP POLICY IF EXISTS "reading_progress_select_own" ON public.reading_progress;
CREATE POLICY "reading_progress_select_own" ON public.reading_progress
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "reading_progress_insert_own" ON public.reading_progress;
CREATE POLICY "reading_progress_insert_own" ON public.reading_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "reading_progress_update_own" ON public.reading_progress;
CREATE POLICY "reading_progress_update_own" ON public.reading_progress
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "reading_progress_delete_own" ON public.reading_progress;
CREATE POLICY "reading_progress_delete_own" ON public.reading_progress
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- 12. ADMINISTRATIVE AUDIT LOGS POLICIES (Admin read-only, append-only)
DROP POLICY IF EXISTS "audit_logs_admin_select" ON public.administrative_audit_logs;
CREATE POLICY "audit_logs_admin_select" ON public.administrative_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "audit_logs_admin_insert" ON public.administrative_audit_logs;
CREATE POLICY "audit_logs_admin_insert" ON public.administrative_audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));
-- Note: NO UPDATE OR DELETE policies are created for audit logs (immutable).
