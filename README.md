# Durus — Noor Al-Huda | دروس — نور الهدى

> **Authentic Islamic Learning Platform**  
> *Audio Durus • PDF Library • Multilingual • Community-Connected*

Official Telegram Channel: [https://t.me/ABUJUWEYRIYAA](https://t.me/ABUJUWEYRIYAA)  
Android Package: `com.nooralhuda.durus`  
Expo SDK: `58` (React Native `0.88`, React `19.3`)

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

## Phase 1 Deliverables & Architecture

- **Project Core**: Initialized with Expo SDK 58 and Expo Router file-based routing.
- **Brand Identity**: Original Noor Al-Huda logo designed with an open book on a rehal, pointed Islamic arch motif, crescent & star, and verified Arabic typography (`دروس`, `نور الهدى`).
- **Brand Assets Generated**:
  - `assets/images/icon.png` (1024×1024 master icon)
  - `assets/images/splash-icon.png` (512×512 splash screen)
  - `assets/images/logo.png` (512×512 brand badge)
  - `assets/images/android-icon-foreground.png` (432×432 adaptive foreground)
  - `assets/images/android-icon-background.png` (432×432 adaptive background `#14532D`)
  - `assets/images/android-icon-monochrome.png` (432×432 monochrome silhouette)
  - `assets/images/favicon.png` (64×64 web favicon)
- **Navigation Architecture**: 5 initial tabs in `app/(tabs)/`:
  1. `index.tsx` (Home Screen): Brand bar, Islamic quote hero banner, search bar, 6 category grid chips, featured sample lessons, and Telegram community banner.
  2. `browse.tsx` (Browse Screen): Category filter chips, topic search, count summary, and filtered lesson cards.
  3. `library.tsx` (Library Screen): Saved lessons list with explicit Phase 1 foundation notices.
  4. `downloads.tsx` (Downloads Screen): Offline storage screen explaining Phase 2 download engine without simulated fake downloads.
  5. `settings.tsx` (Settings Screen): Language switcher (English, Arabic, Amharic), appearance mode, official Telegram button, and application metadata.
- **Dedicated Route**: `app/lesson/[id].tsx` (Lesson Details screen with honest audio player placeholder, action buttons, and full description).
- **Telegram Shortcut**: Native Telegram deep linking (`tg://resolve?domain=ABUJUWEYRIYAA`) with automatic web browser fallback (`https://t.me/ABUJUWEYRIYAA`).
- **Multilingual Support**: Extensible `LanguageProvider` with complete translations for English (`en`), Arabic (`ar`, RTL support), and Amharic (`am`).

---

## Project Structure

```text
Durus Islamic Learning Platform/
├── app/
│   ├── (tabs)/
│   │   ├── _layout.tsx         # Tab navigator with 5 accessible tabs
│   │   ├── index.tsx           # Home Screen
│   │   ├── browse.tsx          # Browse Screen (search + category filters)
│   │   ├── library.tsx         # My Library (saved lessons)
│   │   ├── downloads.tsx       # Offline Downloads
│   │   └── settings.tsx        # Settings & Language Switcher
│   ├── lesson/
│   │   └── [id].tsx            # Lesson Details Screen
│   ├── +html.tsx
│   ├── +not-found.tsx
│   ├── modal.tsx               # Brand info modal
│   └── _layout.tsx             # Root layout with Theme & Language providers
├── assets/
│   ├── fonts/
│   └── images/                 # App icon, splash, logo, adaptive icons
├── components/
│   ├── BrandLogo.tsx           # Logo with verified Arabic & English text
│   ├── Button.tsx              # Reusable accessible button variants
│   ├── Card.tsx                # Elevation & surface container
│   ├── CategoryChip.tsx        # Grid & horizontal chip component
│   ├── LessonCard.tsx          # Card with [SAMPLE] badge & play button
│   ├── SearchInput.tsx         # Accessible search input with clear button
│   ├── SectionHeader.tsx       # Section title with "See All" action
│   ├── TelegramBanner.tsx      # Official Telegram shortcut banner
│   └── Themed.tsx              # Safe light/dark mode themed components
├── constants/
│   ├── Colors.ts               # Brand palette tokens
│   ├── Theme.ts                # Typography & spacing scales
│   └── sampleData.ts           # Sample categories & clearly marked sample lessons
├── i18n/
│   ├── translations.ts         # English, Arabic, Amharic dictionaries
│   └── LanguageContext.tsx     # Reactive language provider hook
├── scripts/
│   └── generate_assets.py      # Python script to reproduce PNG brand assets
├── types/
│   └── index.ts                # TypeScript interfaces
├── utils/
│   └── openTelegram.ts         # Telegram launcher with deep link & fallback
├── app.json                    # Expo config with Android package com.nooralhuda.durus
├── package.json
└── tsconfig.json
```

---

## Quickstart & Testing with Expo Go on Android

### Prerequisites
1. **Node.js**: Installed (v22.14.0 LTS recommended).
2. **Git**: Installed (Git 2.56 for Windows).
3. **Android Phone**: Install **Expo Go** from Google Play Store. Connect phone to the same Wi-Fi network as your PC (or use tunnel mode).

### Exact PowerShell Commands

Open PowerShell in this project folder:

```powershell
# 1. Verify TypeScript compiles with 0 errors
npm run typecheck

# 2. Run Expo Doctor checks
npx expo-doctor

# 3. Start Expo Development Server
npm run start
```

### Testing on Your Android Phone
1. Open the **Expo Go** app on your Android phone.
2. Scan the QR code displayed in your PowerShell terminal.
3. The Durus app bundle will load instantly.
4. Test:
   - Language toggling in Settings (English ↔ Arabic ↔ Amharic).
   - Category filtering in Browse.
   - Lesson Details screen navigation.
   - Tapping **Join Our Official Telegram Channel** to open `https://t.me/ABUJUWEYRIYAA`.

---

## Remaining Intentional Limitations (Phase 1 Scope)

In strict accordance with Phase 1 guidelines:
- **Audio Playback Engine**: The player shows UI duration and layout only. No mock audio streaming or fake sound playback is introduced. Real streaming and audio lifecycle handling will be built in Phase 2.
- **Offline File Storage**: The Downloads tab clearly informs users that file downloading will be hooked to genuine background downloaders and local SQLite/filesystem in Phase 2.
- **Database / Auth**: No simulated local database or mock authentication exists; state is currently ephemeral and sample data is clearly badged with `[SAMPLE]`.
