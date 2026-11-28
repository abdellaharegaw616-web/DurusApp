# Durus — Supabase Backend, Authentication & Security Guide

This document describes the Phase 3 backend architecture for the **Durus — Noor Al-Huda (دروس — نور الهدى)** mobile platform. It provides exact instructions for applying migrations, configuring Storage buckets, setting environment variables, and verifying Row Level Security (RLS) policies.

---

## 1. Architectural Overview

```mermaid
flowchart TD
    subgraph Client["Durus Mobile Application (Expo SDK 58)"]
        UI["Mobile Screens (Home, Browse, Lesson, Player, Settings)"]
        AuthCtx["AuthContext & User Session"]
        Services["Data Services (lessonService, categoryService, bookmarkService, progressService)"]
        Cache["Offline Storage (AsyncStorage)"]
    end

    subgraph Supabase["Supabase Cloud Platform"]
        Auth["Supabase Auth (JWT)"]
        Postgres["PostgreSQL Database (RLS Enabled)"]
        Storage["Storage Buckets (lesson-audio, lesson-pdfs, lesson-images)"]
    end

    UI --> Services
    UI --> AuthCtx
    AuthCtx --> Auth
    Services --> Postgres
    Services --> Storage
    Services <--> Cache
```

### Database Tables Summary

| Table | Purpose | RLS Policy Summary |
|---|---|---|
| `public.profiles` | User accounts & roles (`listener`, `editor`, `admin`) | Users view/edit own profile; Admins view all; Role elevation trigger guards self-promotion |
| `public.categories` | 7 core Islamic learning categories | Public view active (`is_active = true`); Admins manage |
| `public.teachers` | Verified scholars & educators | Public view active (`is_active = true`); Admins manage |
| `public.lessons` | Authentic lessons, metadata, and Telegram links | Public view published (`publication_status = 'published'` AND `publication_date <= now()`); Admins manage |
| `public.lesson_media` | Media records (audio, PDF, images) | Public view media for published lessons only; Admins manage |
| `public.bookmarks` | Student saved lessons | Users manage (`SELECT, INSERT, UPDATE, DELETE`) strictly their own records (`user_id = auth.uid()`) |
| `public.listening_progress` | Track audio playback timestamps | Users manage strictly their own records (`user_id = auth.uid()`) |
| `public.reading_progress` | Track PDF page progress | Users manage strictly their own records (`user_id = auth.uid()`) |
| `public.administrative_audit_logs` | Immutable audit trail of admin actions | Admin read & insert only. No updates or deletions allowed |

---

## 2. Step-by-Step Setup Instructions

### Step 1: Create a Supabase Project
1. Go to [https://supabase.com](https://supabase.com) and create an account or sign in.
2. Click **New Project**.
3. Choose a name (e.g., `Durus-Production`), set a secure database password, and select the region closest to your users.
4. Wait 1–2 minutes for the database to provision.

---

### Step 2: Apply Version-Controlled SQL Migrations

Open the **SQL Editor** in your Supabase Dashboard (`https://supabase.com/dashboard/project/<your-project-id>/sql/new`) and run the migration files in numerical order:

#### 1. Migration 001: Initial Schema
- Copy the contents of `supabase/migrations/20261128000001_initial_schema.sql`.
- Paste into SQL Editor and click **Run**.
- *Creates all tables, enums, foreign keys, constraints, and indexes.*

#### 2. Migration 002: Row Level Security (RLS) & Security Guard
- Copy the contents of `supabase/migrations/20261128000002_row_level_security.sql`.
- Paste into SQL Editor and click **Run**.
- *Enables RLS on all 9 tables, establishes the `is_admin()` function, and installs the `prevent_self_role_elevation` trigger.*

#### 3. Migration 003: Storage Buckets & Policies
- Copy the contents of `supabase/migrations/20261128000003_storage_buckets.sql`.
- Paste into SQL Editor and click **Run**.
- *Creates `lesson-audio`, `lesson-pdfs`, and `lesson-images` buckets with public read and admin-only upload/delete policies.*

#### 4. Migration 004: Seed Authentic Categories & Initial Lessons
- Copy the contents of `supabase/migrations/20261128000004_sample_seed.sql`.
- Paste into SQL Editor and click **Run**.
- *Populates the 7 authentic categories (Aqeedah, Tawheed, Fiqh, Hadith, Tafsir, Seerah, Manners), teacher records, and initial published lessons.*

---

### Step 3: Configure Environment Variables

1. In your Supabase Dashboard, go to **Project Settings** -> **API**.
2. Locate:
   - **Project URL** (e.g. `https://xyzcompany.supabase.co`)
   - **Project API Keys** -> `anon` / `public` key
3. In your local project directory, create a `.env` file (copied from `.env.example`):

```bash
# In PowerShell:
Copy-Item .env.example .env
```

4. Edit `.env` with your actual project keys:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.your-actual-anon-key
```

> [!CAUTION]
> **NEVER expose or use the `service_role` key in the mobile application.** The mobile client should strictly use `EXPO_PUBLIC_SUPABASE_ANON_KEY`. All administrative actions must be authenticated via user accounts assigned the `admin` role.

---

### Step 4: Designating Your First Administrator

To prevent users from self-promoting to admin, self-registration always assigns the `listener` role. To designate the first administrator:

1. Register an account inside the mobile app or via Supabase Dashboard -> **Authentication** -> **Users** -> **Add User**.
2. In the Supabase **SQL Editor**, execute:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'your-admin-email@domain.com';
```

---

## 3. Verifying Row Level Security (RLS)

You can verify the security policies using the test queries below in the Supabase SQL Editor:

### Test Case 1: Anonymous Public User Access (Published Lessons)
```sql
-- Simulate an unauthenticated anonymous user
SET ROLE anon;

-- Should return published lessons only:
SELECT id, title_en, publication_status FROM public.lessons;

-- Should return active categories only:
SELECT key, title_en FROM public.categories;

-- Should FAIL or return 0 rows (Bookmarks cannot be read by anonymous users):
SELECT * FROM public.bookmarks;

-- Reset role
RESET ROLE;
```

### Test Case 2: Preventing Unpublished Lesson Leakage
```sql
-- Insert a test draft lesson (as admin)
INSERT INTO public.lessons (
  id, title_en, title_ar, title_am,
  category_id, teacher_id, publication_status
) VALUES (
  gen_random_uuid(), 'Draft Secret Lesson', 'درس مسودة', 'ረቂቅ ትምህርት',
  'c1000000-0000-0000-0000-000000000001',
  't1000000-0000-0000-0000-000000000001',
  'draft'
);

-- Test as anonymous user:
SET ROLE anon;
SELECT * FROM public.lessons WHERE publication_status = 'draft';
-- Result: 0 rows returned (Access denied by RLS).

RESET ROLE;
```

### Test Case 3: Preventing Self-Elevation to Administrator
```sql
-- Attempt to elevate a student to admin directly through client role
-- The trigger `trigger_guard_profile_role` will intercept and raise an exception:
-- 'Access denied: Self-assignment of administrative roles is forbidden.'
```

---

## 4. Mobile Offline & Error Handling

- **Unconfigured Mode**: If `.env` is absent, the app displays a prominent **"Demo Mode (Sample Data)"** banner and falls back to verified sample data without crashing.
- **Offline Caching**: If the user loses network connectivity, previously fetched categories and published lessons are retrieved from `@durus_cached_categories_v1` and `@durus_cached_lessons_v1`.
- **Bookmark & Progress Synchronization**: Bookmarks and listening timestamps are saved both locally in `AsyncStorage` and synced to Supabase when authenticated.
