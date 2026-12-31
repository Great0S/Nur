# Sakina by Nurway — Native Mobile Wrapper (Capacitor 7)

This folder is intentionally isolated from the root web application so `src/` stays completely free of native SDK imports.

## Quick Setup

1. Build the web app at the repository root:
   ```bash
   npm run build
   ```
2. Install Capacitor dependencies inside `mobile/`:
   ```bash
   cd mobile && npm install
   ```
3. Add native platforms (requires Android Studio / Xcode locally):
   ```bash
   npx cap add android
   npx cap add ios
   npx cap sync
   ```

## Required Native Capabilities (Not Automated Here)

### Android (Kotlin / Gradle)
- **Foreground Quran Audio (`MediaSessionService`)**: Implement an AndroidX Media3 `MediaSessionService` so recitation playback continues with screen off, lock-screen controls, Bluetooth headsets, and audio focus ducking.
- **Exact Prayer Alarms**: Add to `AndroidManifest.xml`:
  - `POST_NOTIFICATIONS` (Android 13+ runtime prompt)
  - `SCHEDULE_EXACT_ALARM` (prompt user if revoked; gracefully fall back to inexact reminders)
  - `RECEIVE_BOOT_COMPLETED` (reschedule prayer alerts after reboot)
- **Audio Assets**: Place a trimmed ≤30s `azan_short.wav` file in `android/app/src/main/res/raw/`. Full-length Azan audio should only play via a dedicated foreground service when permitted.
- **Offline Audio Storage**: Store downloaded surah MP3s in `context.noBackupFilesDir` to avoid polluting cloud backups and expose them via `window.SakinaNative.resolveAudioPath`.

### iOS (Swift / Xcode)
- **Background Audio**: Enable `UIBackgroundModes: ["audio"]` and configure `AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)`.
- **Notifications (64-alert cap & 30s sound cap)**: `mobile/src/nativeBridgeInit.js` enforces a rolling cap of 64 scheduled local notifications. Include a ≤30s `azan_short.wav` sound file in the app bundle root; iOS terminates longer notification sounds automatically.
- **Offline Audio Storage**: Save downloaded MP3 files in `Library/Application Support/sakina-audio` with `isExcludedFromBackup = true`.

### Self-Hosted WOFF2 Fonts (Fully Offline First Load)
To guarantee crisp typography with zero network requests on first cold launch:
1. Download WOFF2 files for **Amiri Quran**, **IBM Plex Sans Arabic**, and **Inter**.
2. Place them in `public/fonts/` and declare `@font-face` rules with `font-display: swap` in `src/index.css`.
3. Remove the Google Fonts `<link>` from `src/routes/__root.jsx` once verified locally.
