import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { LiveUpdate } from "@capawesome/capacitor-live-update";
import { writable } from "svelte/store";
import { verifyRelease, runtime } from "./release";

const origin = import.meta.env.VITE_OTA_URL;
const key = import.meta.env.VITE_OTA_PUBLIC_KEY;
export const enabled =
  Capacitor.getPlatform() === "android" && !!origin && !!key;
export const updates = writable("Checking for updates…");
let checking = false;

export async function startUpdates() {
  if (!enabled) return;
  try {
    await LiveUpdate.ready();
    await checkUpdates();
  } catch {
    updates.set("Couldn’t start the updater.");
  }
}

export async function checkUpdates() {
  if (!enabled || !origin || !key || checking) return;
  checking = true;
  updates.set("Checking for updates…");
  try {
    updates.set(await stageUpdate(origin, key, LiveUpdate, App, fetch));
  } catch {
    updates.set("Couldn’t update Attune. Try again later.");
  } finally {
    checking = false;
  }
}

export async function stageUpdate(
  origin: string,
  key: string,
  plugin: Pick<
    typeof LiveUpdate,
    | "getCurrentBundle"
    | "getNextBundle"
    | "getBlockedBundles"
    | "getDownloadedBundles"
    | "downloadBundle"
    | "setNextBundle"
  >,
  app: Pick<typeof App, "getInfo">,
  request: (url: URL, options: RequestInit) => Promise<Response>,
) {
  const current = await plugin.getCurrentBundle();
  const next = await plugin.getNextBundle();
  if (next.bundleId && next.bundleId !== current.bundleId)
    return "Update ready. Fully close and reopen Attune to apply it.";
  const response = await request(new URL("/latest.json", origin), {
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error();
  const release = await verifyRelease(await response.json(), key);
  const { build } = await app.getInfo();
  if (release.build <= Math.max(Number(build), Number(current.bundleId))) {
    return "Attune is up to date.";
  }
  if (release.runtime !== runtime)
    return "Install the latest Android APK to get this update.";
  const bundleId = String(release.build);
  if ((await plugin.getBlockedBundles()).bundleIds.includes(bundleId))
    return "This update couldn’t start. You’re using the built-in version.";
  updates.set("Downloading update…");
  if (!(await plugin.getDownloadedBundles()).bundleIds.includes(bundleId)) {
    await plugin.downloadBundle({
      bundleId,
      signature: release.signature,
      url: new URL("/" + bundleId + ".zip", origin).href,
    });
  }
  await plugin.setNextBundle({ bundleId });
  return "Update ready. Fully close and reopen Attune to apply it.";
}
