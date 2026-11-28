# Durus — Noor Al-Huda Admin Dashboard (`durus-admin`)

Production-oriented Next.js App Router administrative dashboard for managing the Durus Islamic Learning Platform.

## Features

- **Server-Enforced Admin Authentication**: Uses `@supabase/ssr` + Supabase Auth + PostgreSQL `public.is_admin(auth.uid())` RLS policies. Non-admin users are redirected to `/unauthorized`.
- **Dashboard Overview**: Live counts of published lessons, drafts, active categories, teachers, and recent audit activity.
- **Category & Teacher CRUD**: Full multilingual (`EN` / `AR` / `AM`) management with delete protection when referenced by existing lessons.
- **Lesson Editor & Publishing Workflow**: Create drafts, edit multilingual metadata, validate Telegram post URLs (`https://t.me/...`), preview before publishing, publish, unpublish to draft, or archive.
- **Authorized Media Uploads**: Direct-to-Supabase Storage uploads with real progress bars and strict extension, MIME type, and file-size validation (`lesson-audio` ≤ 100 MB, `lesson-pdfs` ≤ 50 MB, `lesson-images` ≤ 10 MB).
- **Immutable Audit Logs**: Tracks lesson creation, edits, status transitions, category/teacher updates, and media uploads/deletions in `administrative_audit_logs`.

## Setup

1. Copy `.env.example` to `.env.local` and configure:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
   ```
   *(Never place a `SUPABASE_SERVICE_ROLE_KEY` in `NEXT_PUBLIC_*` variables or commit `.env.local`.)*

2. Ensure the database migrations in `../supabase/migrations/` (`001` through `004`) have been applied to your Supabase project.

3. **Promote your first Administrator** in the Supabase SQL Editor (self-elevation is blocked by `trigger_guard_profile_role`):
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE email = 'your-admin@example.com';
   ```

4. Run locally:
   ```bash
   npm install
   npm run dev
   ```
   Open [http://localhost:3001](http://localhost:3001).

## Verification Commands

```bash
npm run typecheck
npm test
npm run build
```
