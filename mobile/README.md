# Sakina by Nurway — Capacitor 7 Android Wrapper

This folder is intentionally isolated from the root web application so `src/` stays completely free of native SDK imports. On Android, `SakinaOrtTtsPlugin.kt` runs on-device F5-TTS ONNX inference natively (multi-threaded CPU, XNNPACK, and optional NNAPI) outside the WebView, while `SakinaTtsPlugin.kt` provides native `android.speech.tts.TextToSpeech` as the Android system fallback (since Android WebView lacks `window.speechSynthesis`).

Model weights are **never bundled inside the APK**—they download directly from pinned Hugging Face revisions into app-private `filesDir/sakina-tts-models/<modelId>/` with resumable HTTP Range transfers and SHA-256 verification.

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

3. **Install both native Android plugins**:
   - Copy `mobile/android-plugins/SakinaTtsPlugin.kt` to `mobile/android/app/src/main/java/studio/nurway/sakina/SakinaTtsPlugin.kt`.
   - Copy `mobile/android-plugins/SakinaOrtTtsPlugin.kt` to `mobile/android/app/src/main/java/studio/nurway/sakina/SakinaOrtTtsPlugin.kt`.
   - Replace (or update) `mobile/android/app/src/main/java/studio/nurway/sakina/MainActivity.kt` with `mobile/android-plugins/MainActivity.kt` so both plugins register before `super.onCreate(savedInstanceState)`.
   - Call `initSakinaNativeBridge()` from `mobile/src/nativeBridgeInit.js` during your mobile bootstrap entry point before rendering Sakina.

4. **Add ONNX Runtime for Android to `mobile/android/app/build.gradle`**:
   Inside the `dependencies { ... }` block:
   ```gradle
   implementation "com.microsoft.onnxruntime:onnxruntime-android:1.21.0"
   ```
   *(Check Maven Central if you want a newer `1.x` release.)*

5. **Update `mobile/android/app/src/main/AndroidManifest.xml`**:
   Add TTS engine discovery inside `<manifest>` (required on Android 11+ / API 30+):
   ```xml
   <queries>
     <intent>
       <action android:name="android.intent.action.TTS_SERVICE" />
     </intent>
   </queries>
   ```
   Also keep `INTERNET`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, and `RECEIVE_BOOT_COMPLETED` inside `<manifest>`.

6. **Sync and open Android Studio**:
   ```bash
   npx cap sync android
   npx cap open android
   ```

7. **Build & Test APK on a Physical Android Device**:
   - In Android Studio: **Build > Build Bundle(s) / APK(s) > Build APK(s)** (or press **Run** onto a physical USB-debugging phone; physical devices give real native CPU/XNNPACK/NNAPI speed whereas emulators distort RTF).
   - Launch Sakina on the phone and test:
     1. Open **Narrator's Voice** (`/tts-test`) or **Settings > Narrator's Voice**.
     2. Confirm CPU cores, `>= 40%` default thread count, RAM, free storage, and ORT providers (`cpu`, `xnnpack`, optional `nnapi`) populate.
     3. Download **Default (Light · INT8)** (~304.9 MB) and verify SHA-256 passes.
     4. Run the benchmark at **32 steps** (default), then compare **16** and **8** steps by ear and measured RTF.
     5. Record exact measured `synthTimeMs / audioDurationMs`, `backend`, `activeThreads`, and `cpuArenaEnabled` reported by your phone.
     6. Test **Device / System Voice** fallback (`SakinaTtsPlugin`) and quoted Quran ayah pause prompt.

8. **Verification Note**:
   `SakinaOrtTtsPlugin.kt` has **not** been compiled or benchmarked on a real Android phone inside this web workspace. Run Gradle sync and device tests in Android Studio and share any compiler error or real-device RTF log so we can tune it accurately.
