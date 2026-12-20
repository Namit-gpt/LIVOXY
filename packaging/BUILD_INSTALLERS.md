# Building LIVOXY Installers (`.exe`, `.apk`, and `.aab`)

LIVOXY includes self-contained packaging setups for **Windows (`.exe`)** and **Android (`.apk` & `.aab`)**, plus an automated **GitHub Actions** workflow so you can generate all three installers in the cloud with one click.

---

## Option 1: 1-Click Cloud Build via GitHub Actions (Recommended — No Local SDKs Required)

1. Export or push this project to a GitHub repository.
2. Open your repository on GitHub → click the **Actions** tab.
   - Pushing to `main` or `master` **automatically starts** **Build LIVOXY Installers (EXE, APK, AAB)**.
   - You can also trigger a manual build anytime by selecting **Build LIVOXY Installers (EXE, APK, AAB)** → **Run workflow**:
     - **Standalone Offline Mode (default)**: Leave `app_url` blank to bundle LIVOXY completely inside the `.exe`, `.apk`, and `.aab` (starts clean with zero pre-filled tasks, includes Local AI Assistant, Browser Voice, all 4 themes, 10 soundscapes, and 8 WebGL2 backdrops).
     - **Connected Cloud Mode (optional)**: Paste your deployed HTTPS LIVOXY URL into `app_url` if you want the installers to connect to your live Cloud SQL & Gemini backend (with automatic offline fallback on desktop).
3. Once the workflow finishes (~4–6 minutes), download all three artifacts from the bottom of the workflow run:
   - **`LIVOXY-Windows-EXE`** → `LIVOXY-Setup-2.2.0.exe` (installer) and `LIVOXY-Portable-2.2.0.exe` (portable)
   - **`LIVOXY-Android-APK`** → `LIVOXY-debug.apk` (install directly on Android) and `LIVOXY-release.apk` (if signed)
   - **`LIVOXY-Android-AAB`** → `LIVOXY-release.aab` (Google Play Store bundle)

> **Automatic GitHub Releases & Play Store Versioning:** Pushing a git tag like `v2.2.0` runs typechecking and unit tests first, then builds and attaches the `.exe`, `.apk`, and `.aab` files to a GitHub Release page. Android `versionCode` increments automatically on every CI run for Google Play `.aab` updates.

### Optional: Google Play Release Signing Secrets
To automatically sign your `.aab` and release `.apk` for Google Play in GitHub Actions, add these 4 repository secrets under **Settings → Secrets and variables → Actions**:
- `ANDROID_KEYSTORE_BASE64` — Base64-encoded `.jks` / `.keystore` file (`base64 -w 0 my-release-key.jks`)
- `ANDROID_KEYSTORE_PASSWORD` — Keystore password
- `ANDROID_KEY_ALIAS` — Key alias
- `ANDROID_KEY_PASSWORD` — Key password

---

## Option 2: Build Locally on Your Computer

### Windows `.exe` (requires Node.js 22+ on Windows)
```bash
npm install --legacy-peer-deps
npm run build
cd packaging/desktop
npm install
npm run build:win
```
Your installers will appear in `packaging/desktop/release/`:
- `LIVOXY-Setup-2.2.0.exe`
- `LIVOXY-Portable-2.2.0.exe`

### Android `.apk` & `.aab` (requires Node.js 22+, Java 21, and Android SDK / Android Studio)
```bash
npm install --legacy-peer-deps
npm run build
cd packaging/android
npm install
npx cap add android
npm run sync
cd android
./gradlew assembleDebug bundleRelease
```
Outputs:
- **APK:** `packaging/android/android/app/build/outputs/apk/debug/app-debug.apk`
- **AAB:** `packaging/android/android/app/build/outputs/bundle/release/app-release.aab`
