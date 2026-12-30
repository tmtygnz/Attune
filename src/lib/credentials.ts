import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";
const key = "attune.openrouter",
  permission = "attune.guide.recordAccess";
let session: string | null = null;
export async function readKey() {
  return Capacitor.isNativePlatform() ? SecureStorage.getItem(key) : session;
}
export async function storeKey(value: string | null) {
  if (!Capacitor.isNativePlatform()) {
    session = value;
    return;
  }
  if (value) await SecureStorage.setItem(key, value);
  else if (await readKey()) await SecureStorage.removeItem(key);
}
export async function readAccess() {
  return (await Preferences.get({ key: permission })).value === "enabled";
}
export async function saveAccess(value: boolean) {
  if (value) await Preferences.set({ key: permission, value: "enabled" });
  else await Preferences.remove({ key: permission });
}
