# Native Packaging Guide (Android & iOS)

Sakina is designed to run cleanly as a single React 19 UI wrapped in **Capacitor** for Android and iOS, keeping `src/` free of platform SDK imports (per `AGENTS.md`).

## 1. Prerequisites
- Build the web bundle first: `npm run build`
- Create a **separate** packaging directory (e.g. `mobile/`) so Capacitor dependencies and Gradle/Xcode projects stay isolated from the Cloudflare Worker web repo.

## 2. Core Native Capabilities to Bridge
Map these to `window.SakinaNative` (consumed by `src/lib/nativeBridge.js`):

1. **Background Audio (Required)**
   - **Android:** Foreground `MediaSessionService` + media notification + audio focus ducking.
   - **iOS:** `AVAudioSession` (`.playback` category) + `MPRemoteCommandCenter` + `MPNowPlayingInfoCenter`.
   - Sync metadata/actions with `navigator.mediaSession` already wired in `src/lib/player.jsx`.

2. **Exact Prayer Alerts (Required)**
   - **Android 12+:** `SCHEDULE_EXACT_ALARM` + `POST_NOTIFICATIONS` + custom notification channel for azan audio.
   - **iOS:** `UNUserNotificationCenter` scheduled local alarms (note: custom notification sounds are capped at 30s on iOS).

3. **Durable Offline Storage**
   - Mirror downloaded surahs from `src/lib/offlineAudio.js` into native app storage (Android internal files / iOS Application Support excluded from iCloud/eviction).

4. **System Bars, Safe Areas & Icons**
   - Status/navigation bar tinting via `window.SakinaNative.setStatusBar({ color, style })`.
   - Adaptive icon: shield mark from `src/components/AppShell.jsx` on `#114034` background.
   - Self-host subsetted WOFF2 files for `Amiri Quran`, `Amiri`, `IBM Plex Sans Arabic`, and `Inter` in the app bundle for offline first launch.

5. **Haptics & Native Share**
   - Map `window.SakinaNative.haptic("light" | "medium" | "success")` to Android `HapticFeedbackConstants` and iOS `UIImpactFeedbackGenerator` / `UINotificationFeedbackGenerator`.
   - Map `window.SakinaNative.share({ title, text, url })` to the native OS share sheet.
