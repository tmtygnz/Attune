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

The mobile smoke test uses installed Edge on Windows. On other systems run bunx playwright install chromium first. It builds a separate bundle with dummy Firebase values and intercepts Firebase and OpenRouter requests in a temporary browser context.

Run bun run sync to rebuild and copy the site into Android. Local Android compilation is optional and requires JDK 21 and Android SDK 36. With a device or emulator connected, run bun run android.

## Data and Guide

Periods and check-ins use Capacitor Preferences. Personal keys use Android secure storage or browser memory until reload. Configure the key in Settings. Enable Guide record access only with permission. Each request then includes recent periods, check-ins including custom entries, and a fresh forecast. Leaving Guide clears the conversation on this device. OpenRouter and model providers process sent messages separately.

Phase and mood estimates are uncertain. Hormone curves are illustrative. Do not use forecasts for contraception.

## Required Firebase sign-in

Sign-in is required before setup, restore or tracker access. Existing Firebase sessions persist across restarts. Use a dedicated Firebase project and register a web app for both browser and Capacitor builds.

1. Enable Email/Password in Firebase Authentication. Create a Cloud Firestore database in production mode.
2. Publish the account and pair rules from `firestore.rules` before signing in. Use the Firebase console or run `firebase deploy --only firestore:rules --project YOUR_PROJECT_ID` from this folder. Review existing rules before replacing any shared configuration.
3. Copy the public web app values into an ignored `.env.local` file. Never put a service account or admin credentials in the client.

   ```dotenv
   VITE_FIREBASE_API_KEY=
   VITE_FIREBASE_PROJECT_ID=
   VITE_FIREBASE_APP_ID=
   ```
4. Add the same three names and values under GitHub repository Settings → Secrets and variables → Actions → Variables for APK builds. Restart the dev server or rebuild. Use HTTPS or localhost.
5. Test with sample records and two separate accounts. Confirm one account cannot read or write another account's document before entering private information.

Sign in before setup. Settings includes sync and sign-out controls. Device records and Guide credentials are scoped by account. Existing users need to re-enter Guide credentials. A new account syncs when setup finishes. A returning account can restore a saved profile without repeating setup. Each account has one versioned snapshot in `users/{uid}` containing profile, theme, periods, check-ins and care tasks. Predictions are recalculated locally. The snapshot is readable by project administrators and is not end-to-end encrypted. Keep it under 1 MB. Never include OpenRouter credentials, chat or record access in a backup.

Live listeners refresh the active profile and linked cycle. Sync also runs after local saves, on reconnect, on return to the app and once a minute while visible. If both copies changed, choose one in Settings → Account & sync. Export a backup first. The copies are not merged. Sign-out leaves records on the device. Deleting device data signs out and leaves Firebase data intact. To remove a cloud copy, sign out on every device and delete the user's Firestore document separately.

Run `bun run test:mobile` to check the sign-in gate, simulated Android picker recovery, sync, and tracker flows. Verify deployed rules and real provider credentials separately.

Signup saves your name in your Firebase profile. Your partner’s name is entered separately during setup.

## Partner linking and Android notifications

Keep Firebase on Spark. Enable the Firebase Cloud Messaging API and Firestore in the project used by the app. Use a free Cloudflare Workers account. From the repository root run

```sh
bun install --frozen-lockfile
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules --project YOUR_PROJECT_ID
npx wrangler login
npx wrangler deploy
npx wrangler secret put FIREBASE_SERVICE_ACCOUNT
```

Review existing Firestore rules first. For the last command, create a dedicated Google Cloud service account with Cloud Datastore User and Firebase Cloud Messaging API Admin roles. Supply the complete JSON key through the hidden Worker secret prompt, in one line. Keep it outside the repository, app and VITE variables. This credential can access the database. The Android google-services.json is a separate file.

Set the public HTTPS workers.dev URL from deploy as the GitHub Actions repository variable VITE_PARTNER_WORKER_URL and in .env.development.local for the web dev server. Keep ATTUNE_GOOGLE_SERVICES_JSON as the Android build secret. Rebuild the APK. Redeploy the Worker after backend changes. No Cloud Functions, billing upgrade or scheduled cloud jobs are needed. Free tiers have request and CPU limits.

1. In My cycle, finish setup and choose Settings → Create invite code. Send the code privately. It grants access to the first other signed-in account that redeems it within ten minutes. Cancel it or create another to invalidate it.
2. On a second account, use I have an invite code during setup or My partner’s cycle in Settings. Both can edit cycle details, notes and check-ins in pairs/{id}. Each device computes the forecasts. Themes, Care lists and Guide credentials stay separate. Concurrent edits can require a choice in Account & sync.
3. Each Android device can enable notifications and optionally morning forecasts. Open Care → For my partner → Send notification. Sent means Firebase accepted the request. Verify receipt on the other device. Android schedules seven local forecasts around 8 am, refreshing on app open and record changes. Open weekly to renew. Closed apps can show older estimates. Sparse histories trigger a check-in reminder. Messages and estimates can appear on lock screens.
4. Either person can disconnect in Settings. This removes the shared document and returns its history to the cycle owner. The partner resumes their previous tracker. Disconnect before deleting a cloud account. Previously exported copies and offline devices cannot be remotely erased.

## Shared Guide access

In Settings > Guide, either linked partner can share a new or saved key. Sharing is explicit. The shared key takes priority until either member removes it or unpairs. Personal keys remain available as a fallback. Each account chooses its own free model per device. Automatic uses OpenRouter's free router.

The Worker requires a stable GUIDE_ENCRYPTION_KEY secret (32 random bytes encoded as base64). Set it once using Wrangler secret put. Replacing it makes existing shared keys unreadable. Keep guideKeys/{pairId} inaccessible to client reads and writes as in the default Firestore rules. The pair document exposes only availability. The Worker authenticates each request, decrypts the key for that pair and forwards the chat and any permitted records to OpenRouter. It does not save messages in Firestore. Both partners use the same provider quota. Review provider logging settings before sharing.

## Enable Android updates without Google Play

Until you configure OTA, GitHub Actions keeps building the preview APK. The release APK uses a separate Android package. Export a backup on each phone and keep the preview installed until you verify your records in the release.

1. Run `node scripts/signing-keys.mjs` once with a JDK on your path. It creates `attune-signing` in your home directory and refuses to overwrite it. Back up the folder securely. Keep using the same Android key for future APKs.
2. In Firebase, register `app.attune.care` with the printed SHA-1 and SHA-256 fingerprints. Keep `app.attune.care.preview` registered too. If you use Google services, refresh the GitHub secret `ATTUNE_GOOGLE_SERVICES_JSON` with a file containing both Android clients.
3. Create a Cloudflare Pages Direct Upload project with production branch `main`. Use a dedicated project. Anyone with the URL can read the web bundle. Keep credentials and personal records out of the web build.
4. In GitHub Settings → Secrets and variables → Actions, copy the contents of these files into **secrets** of the same name. Preserve PEM line breaks.
   - `ATTUNE_RELEASE_KEYSTORE_BASE64`
   - `ATTUNE_RELEASE_PASSWORD`
   - `OTA_PRIVATE_KEY`
5. Add `CLOUDFLARE_API_TOKEN` as a secret with Pages edit access for your account. Add these repository **variables** alongside the existing Firebase and partner variables.
   - `CLOUDFLARE_ACCOUNT_ID` holds the Cloudflare account ID.
   - `OTA_PAGES_PROJECT` holds the project name.
   - `VITE_OTA_PUBLIC_KEY` holds the contents of the public key file.
   - `VITE_OTA_URL` holds `https://PROJECT.pages.dev` with your project name and no trailing slash.
6. Run Build APK manually on main. Download the Android artifact and install `Attune-release.apk` on both phones. Manual runs do not publish OTA updates. The first check can fail until the first main push publishes a bundle.

Each successful main push publishes a signed manifest and ZIP. Attune checks on cold launch, on return to the foreground at least 15 minutes after the previous check, or through Settings → App updates. A signed update ready within five seconds of launch applies automatically if you have not interacted with or left Attune. Otherwise it applies on the next cold launch. If startup fails to report ready within 20 seconds, the plugin can restore the built-in app and block that bundle. To undo a faulty update, publish the corrected code in a new main push. Keep the workflow run number increasing.

Increment `runtime` in `src/lib/release.ts` before shipping web code that needs new native plugins, permissions or incompatible Android changes. Install the new release APK on both phones. Changing the trusted signing key or update host also requires a new APK.

To test on a phone, publish a small visible text change after installing the release. Check Settings, fully close Attune and reopen offline. Verify the change and your records, then reconnect and check again. The same build should report that it is up to date.
