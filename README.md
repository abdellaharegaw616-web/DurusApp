# Durus — Noor Al-Huda | دروس — نور الهدى

> **Authentic Islamic Learning Platform**  
> *Audio Durus • PDF Library • Multilingual • Supabase Backend • Community-Connected*

Official Telegram Channel: [https://t.me/ya_selefiyochi_mesjid](https://t.me/ya_selefiyochi_mesjid)  
Android Package: `com.nooralhuda.durus`  
Expo SDK: `58` (React Native `0.88`, React `19.3`)  
Backend: Supabase PostgreSQL with Row Level Security (RLS)

---

## Brand Foundation & Palette

| Token | Hex Code | Visual Preview / Usage |
| :--- | :--- | :--- |
| **Forest Green** | `#14532D` | Primary brand color, headers, hero banners, primary buttons |
| **Warm Cream** | `#F8F5EC` | Primary background color, soft container highlights |
| **Gold** | `#C8A951` | Decorative architectural accents, borders, star & crescent, active tabs |
| **Dark Text** | `#1F2937` | High-contrast body & header typography |
| **White** | `#FFFFFF` | Card surfaces, icons, text on dark backgrounds |

---

## Architecture & Progress Across Phases

### Phase 1: Foundation & Brand Identity
- **Expo SDK 58 & Expo Router** file-based routing.
- **Custom Noor Al-Huda Brand Logo**: Open book on a rehal, pointed arch motif, and verified Arabic lettering.
- **Brand Assets**: Full set of 1024×1024 icons, splash screens, adaptive icons, and favicons.
- **Multilingual Support**: Extensible `LanguageProvider` supporting English (`en`), Arabic (`ar` with RTL), and Amharic (`am`).
- **Telegram Shortcut**: Native `tg://resolve?domain=ya_selefiyochi_mesjid` with web fallback to `https://t.me/ya_selefiyochi_mesjid`.

### Phase 2: Complete Mobile User Interface (11 Screens)
1. **Home Screen**: Islamic hero wisdom banner, category grid, live and featured lessons, continue listening card, and Telegram banner.
2. **Browse Categories**: Filter by 7 core topics, search, and dynamic lesson counts.
3. **Search Results**: Multi-field deep search across titles, teachers, and descriptions with sorting.
4. **Category Details**: Dedicated topic screen with sort options (`newest`, `duration`, `title`).
5. **Lesson Details**: Audio duration, PDF page count, scripture quote box, and persistent bookmarks.
6. **Audio Player**: Realistic progress scrubbing, speed control (1.0x to 2.0x), and mini-player.
7. **PDF Document Viewer**: Study reader with Day / Night / Sepia themes and font scaling.
8. **My Library**: Saved bookmarks and listening history with offline caching.
9. **Downloads**: Offline media manager explaining genuine download state machine.
10. **Settings**: Language selector, audio quality preference, cache cleaner, and backend health status.
11. **About Durus**: Scholarly attributions, mission, and technical stack metadata.

### Phase 3: Supabase Database, Authentication, and Security
- **Version-Controlled SQL Migrations** in `supabase/migrations/`:
  1. `20261128000001_initial_schema.sql`: Full DDL for profiles, categories, teachers, lessons, lesson_media, bookmarks, listening_progress, reading_progress, and administrative_audit_logs.
  2. `20261128000002_row_level_security.sql`: Comprehensive Row Level Security (RLS) policies. Public read for published lessons and active categories. Privilege elevation guard trigger preventing users from assigning themselves `admin` role.
  3. `20261128000003_storage_buckets.sql`: Storage buckets (`lesson-audio`, `lesson-pdfs`, `lesson-images`) with public read and admin-only upload/delete policies.
  4. `20261128000004_sample_seed.sql`: Seed data for the 7 authentic categories, verified teachers, and initial lessons.
- **Expo Supabase Integration**:
  - `@supabase/supabase-js` client configured with `@react-native-async-storage/async-storage` session persistence.
  - Environment variables loaded safely via `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
  - Service-role key is **never** bundled or exposed.
- **Typed Data Layer**:
  - `services/supabase.ts`: Health check diagnostics and client initialization.
  - `services/authService.ts`: Student registration, sign-in, session management, and profile roles.
  - `services/lessonService.ts`: Live query of published lessons with offline cache fallback.
  - `services/categoryService.ts`: Dynamic active category fetching with offline caching.
  - `services/bookmarkService.ts`: Hybrid cloud-sync and local bookmark persistence.
  - `services/progressService.ts`: Listening and reading progress persistence.
  - `context/AuthContext.tsx`: App-wide authentication and role provider.
- **Setup Guide**: Comprehensive step-by-step instructions in `docs/SUPABASE_SETUP.md`.

---

## Project Structure

```text
Durus Islamic Learning Platform/
├── app/
│   ├── (tabs)/
│   │   ├── _layout.tsx         # Tab navigator with 5 accessible tabs
│   │   ├── index.tsx           # Home Screen (with Supabase live data & banner)
│   │   ├── browse.tsx          # Browse Screen (search + category filters)
│   │   ├── library.tsx         # My Library (cloud-synced bookmarks & history)
│   │   ├── downloads.tsx       # Offline Downloads
│   │   └── settings.tsx        # Settings, Health Check & Student Account
│   ├── category/
│   │   └── [id].tsx            # Category Details Screen
│   ├── lesson/
│   │   └── [id].tsx            # Lesson Details Screen (with progress tracking)
│   ├── player/
│   │   └── [id].tsx            # Audio Player Interface
│   ├── pdf/
│   │   └── [id].tsx            # PDF Document Viewer
│   ├── about.tsx               # About Durus Screen
│   ├── search.tsx              # Deep Search Screen
│   ├── modal.tsx               # Information modal
│   └── _layout.tsx             # Root layout with Auth, Language, Bookmark & Player providers
├── assets/
│   ├── fonts/
│   └── images/                 # App icons, splash, logo, and adaptive icons
├── components/
│   ├── BrandLogo.tsx           # Logo with verified Arabic & English typography
│   ├── Button.tsx              # Reusable accessible button variants
│   ├── CategoryChip.tsx        # Grid & horizontal category chip
│   ├── LessonCard.tsx          # Lesson card with teacher and media badges
│   ├── SearchInput.tsx         # Search input with clear button
│   ├── SectionHeader.tsx       # Section title with "See All" action
│   ├── StateViews.tsx          # Loading, Empty, and Error state views
│   └── TelegramBanner.tsx      # Official Telegram shortcut banner
├── constants/
│   ├── Colors.ts               # Brand palette tokens (#14532D, #F8F5EC, #C8A951)
│   ├── Theme.ts                # Typography and spacing scales
│   └── sampleData.ts           # Authentic fallback content for offline/demo mode
├── context/
│   ├── AuthContext.tsx         # Supabase authentication & user role context
│   ├── BookmarkContext.tsx     # Hybrid cloud & local bookmark context
│   └── PlayerContext.tsx       # Audio player & listening progress context
├── docs/
│   └── SUPABASE_SETUP.md       # Step-by-step Supabase backend & RLS guide
├── i18n/
│   ├── translations.ts         # English, Arabic, and Amharic dictionaries
│   └── LanguageContext.tsx     # Reactive multilingual provider hook
├── services/
│   ├── authService.ts          # Authentication & user profile service
│   ├── bookmarkService.ts      # Cloud-synchronized bookmark service
│   ├── categoryService.ts      # Active category data access
│   ├── lessonService.ts        # Published lesson data access & cache
│   ├── progressService.ts      # Audio & reading progress persistence
│   └── supabase.ts             # Supabase client & health check diagnostics
├── supabase/
│   └── migrations/             # Version-controlled PostgreSQL SQL migrations
│       ├── 20261128000001_initial_schema.sql
│       ├── 20261128000002_row_level_security.sql
│       ├── 20261128000003_storage_buckets.sql
│       └── 20261128000004_sample_seed.sql
├── types/
│   ├── database.ts             # Supabase PostgreSQL schema interfaces
│   └── index.ts                # Application data types
├── utils/
│   └── openTelegram.ts         # Telegram deep-link launcher
├── .env.example                # Safe environment variable template
├── app.json                    # Expo config with Android package com.nooralhuda.durus
├── package.json
└── tsconfig.json
```

---

## Quickstart & Testing

### 1. Verification Commands (Run in PowerShell)

```powershell
# Verify TypeScript compiles with 0 errors
npm run typecheck

# Verify Expo project dependencies & config
npx expo-doctor

# Start Expo development server
npm run start
```

### 2. Testing on Your Android Phone

1. Install **Expo Go** on your Android phone from Google Play Store.
2. Ensure your phone is connected to the same Wi-Fi network as your PC (or run `npx expo start --tunnel`).
3. Scan the terminal QR code in Expo Go to launch the Durus app.
4. Navigate to **Settings** -> **Backend & Security (Supabase)** to run the backend health test.
5. In **Settings** -> **Student Account & Cloud Sync**, test user registration and sign-in.
