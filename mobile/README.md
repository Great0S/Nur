# Sakina by Nurway — Capacitor 7 Android Wrapper

This folder is intentionally isolated from the root web application so `src/` stays completely free of native SDK imports. On Android, neural synthesis runs on-device inside the WebView Web Worker via ONNX Runtime Web (WebGPU with WASM fallback), while `SakinaTtsPlugin.kt` provides native `android.speech.tts.TextToSpeech` as the Android system fallback (since Android WebView lacks `window.speechSynthesis`).

## Exact Steps to Build & Test the Android APK in Android Studio

1. **Build the web client bundle at repository root**:
   ```bash
   npm run build
   ```
   Verify `dist/client/` exists and contains the compiled web app.

2. **Install Capacitor dependencies and add the Android platform** (from inside `mobile/`):
   ```bash
   npm install
   npx cap add android
   ```

3. **Install the native Android `TextToSpeech` fallback plugin**:
   - Copy `mobile/android-plugins/SakinaTtsPlugin.kt` to `mobile/android/app/src/main/java/studio/nurway/sakina/SakinaTtsPlugin.kt`.
   - Replace (or update) `mobile/android/app/src/main/java/studio/nurway/sakina/MainActivity.kt` with `mobile/android-plugins/MainActivity.kt` so `registerPlugin(SakinaTtsPlugin::class.java)` runs before `super.onCreate(savedInstanceState)`.
   - Call `initSakinaNativeBridge()` from `mobile/src/nativeBridgeInit.js` during your mobile bootstrap entry point before rendering Sakina.

4. **Update `mobile/android/app/src/main/AndroidManifest.xml`**:
   Add TTS engine discovery inside `<manifest>` (required on Android 11+ / API 30+):
   ```xml
   <queries>
     <intent>
       <action android:name="android.intent.action.TTS_SERVICE" />
     </intent>
   </queries>
   ```
   Also keep `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, and `RECEIVE_BOOT_COMPLETED` inside `<manifest>` for Azan/prayer reminders.

5. **Sync and open Android Studio**:
   ```bash
   npx cap sync android
   npx cap open android
   ```

6. **Build & Test APK on Device / Emulator**:
   - In Android Studio: **Build > Build Bundle(s) / APK(s) > Build APK(s)** (or press **Run** onto a physical USB-debugging phone; physical devices give real WASM/WebGPU speed whereas emulators distort RTF).
   - Launch Sakina on the phone and test:
     1. Open `/tts-test` (or **Settings > On-device neural narrator > Voice & RTF Lab**).
     2. Verify WebGPU / WASM SIMD / free storage probes populate.
     3. Download `SILMA TTS v1 (Male · INT8)` (~304.9 MB) and verify automatic post-download RTF benchmark (`<= 2.5×`).
     4. Test Arabic MSA & English synthesis + audio cache replay + Hadith Listen button + quoted Quran ayah pause prompt.
     5. Switch narrator to `Device / System Voice` and verify Android `TextToSpeech` speaks cleanly via `SakinaTtsPlugin`.

7. **Note on Kotlin ONNX Runtime Plugin**:
   No native Kotlin ORT plugin is bundled yet by design. Only if your physical Android device tests show Android WebView WASM/WebGPU is >2.5× RTF or crashes under memory pressure, report the measured numbers and we will add a Kotlin ORT Capacitor plugin behind the same `src/lib/tts/` interface.
