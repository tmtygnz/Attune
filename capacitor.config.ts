import type { CapacitorConfig } from "@capacitor/cli";
import { existsSync } from "node:fs";
const publicKey = process.env.VITE_OTA_PUBLIC_KEY;
const url = process.env.VITE_OTA_URL;
if (url || publicKey) {
  if (
    !url ||
    new URL(url).protocol !== "https:" ||
    !publicKey?.startsWith("-----BEGIN PUBLIC KEY-----")
  )
    throw Error("OTA requires HTTPS and a PEM public key");
}
const config: CapacitorConfig = {
  appId: "app.attune.care",
  appName: "Attune",
  webDir: "dist",
  backgroundColor: "#050506",
  android: {
    allowMixedContent: false,
    // The native Firebase plugin initializes at launch and requires Android resources.
    includePlugins: existsSync("android/app/google-services.json")
      ? undefined
      : [
          "@aparajita/capacitor-secure-storage",
          "@capacitor/app",
          "@capawesome/capacitor-live-update",
          "@capacitor/haptics",
          "@capacitor/preferences",
          "@capacitor/local-notifications",
        ],
  },
  plugins: {
    LiveUpdate: publicKey
      ? {
          publicKey,
          readyTimeout: 20000,
          autoBlockRolledBackBundles: true,
          autoDeleteBundles: true,
        }
      : {},
    PushNotifications: { presentationOptions: ["alert", "sound"] },
  },
};
export default config;
