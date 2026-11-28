-- ==============================================================================
-- DURUS — NOOR AL-HUDA (دروس — نور الهدى)
-- Migration 001: Initial Schema
-- Tables: profiles, categories, teachers, lessons, lesson_media, bookmarks,
--         listening_progress, reading_progress, administrative_audit_logs
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. ENUM TYPES
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('listener', 'editor', 'admin');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE publication_status AS ENUM ('draft', 'published', 'archived');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE media_type AS ENUM ('audio', 'pdf', 'image');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 3. REUSABLE UPDATED_AT TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. PROFILES TABLE (Linked with Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  role user_role NOT NULL DEFAULT 'listener',
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('ar', 'en', 'am')),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Trigger for updated_at on profiles
DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON public.profiles;
CREATE TRIGGER trigger_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Automatic profile creation upon Supabase auth sign-up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'listener' -- Enforce listener role on initial self-registration
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 5. CATEGORIES TABLE
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL CHECK (key ~ '^[a-z0-9_-]+$'),
  icon text NOT NULL DEFAULT 'book',
  title_en text NOT NULL,
  title_ar text NOT NULL,
  title_am text NOT NULL,
  description_en text,
  description_ar text,
  description_am text,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trigger_categories_updated_at ON public.categories;
CREATE TRIGGER trigger_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 6. TEACHERS TABLE
CREATE TABLE IF NOT EXISTS public.teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en text NOT NULL,
  name_ar text NOT NULL,
  name_am text NOT NULL,
  role_en text NOT NULL DEFAULT 'Islamic Scholar & Educator',
  role_ar text NOT NULL DEFAULT 'عالم ومربي إسلامي',
  role_am text NOT NULL DEFAULT 'የእስልምና ምሁርና አስተማሪ',
  bio_en text,
  bio_ar text,
  bio_am text,
  avatar_path text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trigger_teachers_updated_at ON public.teachers;
CREATE TRIGGER trigger_teachers_updated_at
  BEFORE UPDATE ON public.teachers
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 7. LESSONS TABLE
CREATE TABLE IF NOT EXISTS public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_en text NOT NULL,
  title_ar text NOT NULL,
  title_am text NOT NULL,
  description_en text,
  description_ar text,
  description_am text,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE RESTRICT,
  language text NOT NULL DEFAULT 'ar' CHECK (language IN ('ar', 'en', 'am')),
  original_language text NOT NULL DEFAULT 'ar' CHECK (original_language IN ('ar', 'en', 'am')),
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  telegram_post_url text CHECK (telegram_post_url IS NULL OR telegram_post_url ~ '^https:\/\/t\.me\/'),
  publication_status publication_status NOT NULL DEFAULT 'draft',
  publication_date timestamptz,
  is_featured boolean NOT NULL DEFAULT false,
  transcript_en text,
  transcript_ar text,
  transcript_am text,
  creator_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trigger_lessons_updated_at ON public.lessons;
CREATE TRIGGER trigger_lessons_updated_at
  BEFORE UPDATE ON public.lessons
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 8. LESSON MEDIA TABLE
CREATE TABLE IF NOT EXISTS public.lesson_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  media_type media_type NOT NULL,
  storage_path text NOT NULL,
  filename text NOT NULL,
  mime_type text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  duration_seconds integer CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  page_count integer CHECK (page_count IS NULL OR page_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trigger_lesson_media_updated_at ON public.lesson_media;
CREATE TRIGGER trigger_lesson_media_updated_at
  BEFORE UPDATE ON public.lesson_media
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 9. BOOKMARKS TABLE
CREATE TABLE IF NOT EXISTS public.bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_bookmarks_user_lesson UNIQUE (user_id, lesson_id)
);

-- 10. LISTENING PROGRESS TABLE
CREATE TABLE IF NOT EXISTS public.listening_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  position_seconds integer NOT NULL DEFAULT 0 CHECK (position_seconds >= 0),
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  is_completed boolean NOT NULL DEFAULT false,
  last_listened_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_listening_progress_user_lesson UNIQUE (user_id, lesson_id)
);

DROP TRIGGER IF EXISTS trigger_listening_progress_updated_at ON public.listening_progress;
CREATE TRIGGER trigger_listening_progress_updated_at
  BEFORE UPDATE ON public.listening_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 11. READING PROGRESS TABLE
CREATE TABLE IF NOT EXISTS public.reading_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  last_page integer NOT NULL DEFAULT 1 CHECK (last_page >= 1),
  total_pages integer NOT NULL DEFAULT 1 CHECK (total_pages >= 1),
  is_completed boolean NOT NULL DEFAULT false,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_reading_progress_user_lesson UNIQUE (user_id, lesson_id)
);

DROP TRIGGER IF EXISTS trigger_reading_progress_updated_at ON public.reading_progress;
CREATE TRIGGER trigger_reading_progress_updated_at
  BEFORE UPDATE ON public.reading_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 12. ADMINISTRATIVE AUDIT LOGS TABLE
CREATE TABLE IF NOT EXISTS public.administrative_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_table text NOT NULL,
  target_id uuid,
  details jsonb DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_categories_key ON public.categories(key);
CREATE INDEX IF NOT EXISTS idx_categories_display_order ON public.categories(display_order) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_teachers_active ON public.teachers(is_active);

CREATE INDEX IF NOT EXISTS idx_lessons_category ON public.lessons(category_id);
CREATE INDEX IF NOT EXISTS idx_lessons_teacher ON public.lessons(teacher_id);
CREATE INDEX IF NOT EXISTS idx_lessons_status_date ON public.lessons(publication_status, publication_date DESC);
CREATE INDEX IF NOT EXISTS idx_lessons_featured ON public.lessons(is_featured) WHERE publication_status = 'published';

CREATE INDEX IF NOT EXISTS idx_lesson_media_lesson ON public.lesson_media(lesson_id);
CREATE INDEX IF NOT EXISTS idx_lesson_media_type ON public.lesson_media(media_type);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON public.bookmarks(user_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_lesson ON public.bookmarks(lesson_id);

CREATE INDEX IF NOT EXISTS idx_listening_progress_user ON public.listening_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_listening_progress_lesson ON public.listening_progress(lesson_id);

CREATE INDEX IF NOT EXISTS idx_reading_progress_user ON public.reading_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_reading_progress_lesson ON public.reading_progress(lesson_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_admin_date ON public.administrative_audit_logs(admin_id, created_at DESC);
