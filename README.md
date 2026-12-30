# Attune

Attune runs as a Svelte 5 web app and as an Android app with Capacitor 8. The APK bundles the website, including fonts. Guide chat needs internet and an OpenRouter key. Offline questions, the chart, and the rest of the tracker work locally.

## Develop on a PC

Install Node.js 22.12 or newer and Bun. From this folder run

```sh
bun install --frozen-lockfile
bun run web
```

Open the address Vite prints. Use the browser’s mobile viewport for a phone preview. Swipe the chart, scroll horizontally, or tap a day. Desktop browser storage and Android app storage are separate.

## Build an APK on GitHub

Push this repository to the main branch on GitHub. The Build APK workflow runs automatically on main pushes. To build manually, open Actions, select Build APK, and choose Run workflow. Open a successful run and download the Attune-Android artifact. Extract the ZIP and install Attune-preview.apk on Android. Artifacts expire after 14 days.

The preview uses app.attune.care.preview and can coexist with the old Expo app. To transfer records, open Settings in the old app, copy an exported backup, then choose Restore a backup on the new welcome screen. Verify the imported periods and check-ins before removing the old app. Backups contain personal data in plain text. They exclude the API key and Guide sharing preference.

### Keep the same preview signing identity

Without a configured key, separate GitHub runners may generate different debug signatures. Android can then refuse an update. Export a backup before uninstalling any existing build. Uninstalling erases that app’s local data.

For repeat installations, create a dedicated debug key once with the JDK in PowerShell. Keep the file outside the repository.

```powershell
keytool -genkeypair -keystore "$HOME/attune-preview.jks" -storetype JKS -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME/attune-preview.jks")) | Set-Clipboard
```

In GitHub repository Settings, open Secrets and variables, Actions, then New repository secret. Paste the clipboard into ATTUNE_DEBUG_KEYSTORE_BASE64. Keep this secret and the keystore private. This workflow produces a debuggable preview. Use sample data for testing. Use a separate release key and a release build for distribution.

## Verify locally

```sh
bun run check
bun run test
bun run build
bun run test:mobile
```

The mobile smoke test uses installed Edge on Windows. On other systems run bunx playwright install chromium first. It loads the production bundle in a temporary browser context and intercepts the OpenRouter request with a sample response.

Run bun run sync to rebuild and copy the site into Android. Local Android compilation is optional and requires JDK 21 and Android SDK 36. With a device or emulator connected, run bun run android.

## Data and Guide

Periods and check-ins use Capacitor Preferences. The Android API key uses secure storage. The browser keeps its key in memory until reload. Configure the key in Settings. Enable Guide record access only with permission. Each request then includes recent periods, check-ins including custom entries, and a fresh forecast. Leaving Guide clears the conversation on this device. OpenRouter and model providers process sent messages separately.

Phase and mood estimates are uncertain. Hormone curves are illustrative. Do not use forecasts for contraception.
