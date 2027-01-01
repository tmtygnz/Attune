import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";
let key = "attune.openrouter",
  permission = "attune.guide.recordAccess";
let session: string | null = null;
export function selectCredentials(account: string) {
  session = null;
  key = "attune.openrouter." + account;
  permission = "attune.guide.recordAccess." + account;
}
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
import { automatic, freeModel } from "./models";
export async function readModel() {
  const { value } = await Preferences.get({ key: key + ".model" });
  return freeModel(value) ? value : automatic;
}
export async function saveModel(value: string) {
  if (freeModel(value)) await Preferences.set({ key: key + ".model", value });
}
