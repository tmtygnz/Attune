import type { CapacitorConfig } from "@capacitor/cli";
import { existsSync } from "node:fs";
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
          "@capacitor/haptics",
          "@capacitor/preferences",
          "@capacitor/local-notifications",
        ],
  },
  plugins: {
    PushNotifications: { presentationOptions: ["alert", "sound"] },
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ["google.com", "apple.com"],
    },
  },
};
export default config;
