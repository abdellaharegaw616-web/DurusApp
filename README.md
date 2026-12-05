# Durus — Noor Al-Huda | دروس — نور الهدى

> **Local-Only, Offline-First Islamic Learning Application**  
> *Exclusive Content Source: [https://t.me/UstazAbuzarhassenAbutolha](https://t.me/UstazAbuzarhassenAbutolha)*

Android Package: `com.nooralhuda.durus`  
Expo SDK: `58` (React Native `0.88`, React `19.3`)  
Storage Architecture: **100% Local-Only** (`constants/telegramCatalogManifest.json` + `Paths.document/durus_local/catalog_manifest.json` + `AsyncStorage` + `expo-file-system`) — zero cloud databases and zero SQLite.

---

## Brand Foundation & Palette

| Token | Hex Code | Usage |
| :--- | :--- | :--- |
| **Forest Green** | `#14532D` | Primary brand color, headers, active buttons |
| **Warm Cream** | `#F8F5EC` | Primary background surface |
| **Gold** | `#C8A951` | Accents, decorative borders, completion badges |
| **Dark Text** | `#1F2937` | High-contrast body typography |
| **White** | `#FFFFFF` | Card surfaces & contrast labels |

---

## Key Features & Local-Only Architecture

1. **Exclusive Verified Source (`https://t.me/UstazAbuzarhassenAbutolha`)**
   - Every lesson, series (Silsila), Kitab PDF, and audio entry enforces links belonging strictly to `https://t.me/UstazAbuzarhassenAbutolha` (no unverified external channels, no fabricated teachers/lessons).
   - Every item provides a **View Original Telegram Post** action (`tg://resolve?...` with HTTPS fallback).
2. **10 Configurable Learning Categories**
   - Aqeedah & Tawheed, Manhaj & Rudud, Tafsir Al-Quran, Hadith & Shuruh, Fiqh & Fatwa, Seerah & Biography, Tazkiyah & Akhlaq, Quran & Tajweed, Arabic Language, Islamic History.
3. **Path A Manual Lesson & Media Import (`File.pickFileAsync`)**
   - Save a verified `@UstazAbuzarhassenAbutolha` post link, title, ustaz name, language (`en` / `ar` / `am`), Silsila/part, and pick a local audio or Kitab PDF file from device storage (`File.pickFileAsync`), copying it into persistent `Paths.document/durus_local/media/...` with relative path storage.
   - Or attach an authorized direct HTTPS file URL to enqueue verified downloads (`expo-file-system` `DownloadTask` with concurrency limit `2`, pause/resume/cancel/retry, storage checks, and integrity verification).
4. **JSON Manifest Import / Export**
   - Seeded from `constants/telegramCatalogManifest.json` and persisted in `Paths.document/durus_local/catalog_manifest.json`.
   - Settings provides **Import JSON Manifest** (rejects malformed JSON, non-`@UstazAbuzarhassenAbutolha` links, or unsafe paths without wiping saved data) and **Export JSON Manifest**.
5. **Offline Library & Progress Persistence**
   - Offline **Library** sections: Audio Lessons, Silsilas & Series, Saved Lessons, Downloaded Books, Downloaded PDFs, and Recently Studied.
   - Local bookmarks, audio resume position, PDF page progress, and deduplicated completions persist in `AsyncStorage`.
   - Clear distinction between **Not downloaded** (metadata/Telegram link only) and **Downloaded** (verified local file).
6. **Multilingual & RTL Support**
   - Instant switching between English (`en`, LTR), Arabic (`ar`, RTL), and Amharic (`am`, LTR).

---

## Commands (Windows PowerShell)

Run these commands inside `C:\Users\abdela\Desktop\DurusApp`:

```powershell
# Run local unit tests
npm test

# Typecheck TypeScript
npx tsc --noEmit

# Lint source files
npx expo lint

# Check Expo SDK 58 dependency compatibility
npx expo-doctor

# Start Expo dev server for Expo Go on Android
npx expo start
```

> **Note on Android Development Builds (No Android Studio Required Locally):**  
> Expo Go runs standard JS/UI flows and `expo-audio` playback inside the app. Full Android lock-screen media controls and standalone APK/AAB builds should be compiled in the cloud using EAS (`npx eas-cli@latest build --profile development --platform android`).
