import { writable, get } from "svelte/store";
import { Capacitor } from "@capacitor/core";
import type { FirebaseApp } from "firebase/app";
import type { PluginListenerHandle } from "@capacitor/core";
export const link = writable("");
export const push = writable({ enabled: false, daily: false, message: "" });
export const androidPush =
  Capacitor.getPlatform() === "android" &&
  Capacitor.isPluginAvailable("PushNotifications");
let app: FirebaseApp | undefined,
  uid = "",
  session = 0;
let stopUser = () => {},
  stopPair = () => {};
let handlers: PluginListenerHandle[] = [];
export async function call(
  action: string,
  params: Record<string, unknown> = {},
) {
  const current = app,
    origin = session;
  if (!current || !uid) throw Error("Please sign in again.");
  const { getFunctions, httpsCallable } = await import("firebase/functions");
  const run = httpsCallable<unknown, { code?: string; expires?: number }>(
    getFunctions(current),
    "together",
  );
  if (app !== current || origin !== session) throw Error("Account changed.");
  try {
    return (await run({ action, ...params })).data;
  } catch (e) {
    if ((e as any).code === "functions/failed-precondition") throw e;
    throw Error(
      "Couldn’t reach partner services. Check your connection and Firebase deployment.",
    );
  }
}
function deviceKey() {
  return "attune.push." + uid;
}
async function saveDevice(token: string, daily: boolean) {
  const id = session;
  await call("device", {
    token,
    enabled: true,
    daily,
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (id !== session) return;
  localStorage.setItem(deviceKey(), JSON.stringify({ token, daily }));
  push.set({ enabled: true, daily, message: "Notifications enabled." });
}
export async function notifications(enabled: boolean, daily = false) {
  const { PushNotifications: api } =
    await import("@capacitor/push-notifications");
  const saved = JSON.parse(localStorage.getItem(deviceKey()) || "null");
  if (!enabled) {
    const results = await Promise.allSettled([
      api.unregister(),
      ...(saved
        ? [call("device", { token: saved.token, enabled: false })]
        : []),
    ]);
    if (results.every((r) => r.status === "rejected"))
      throw Error("Couldn’t disable notifications. Try again.");
    localStorage.removeItem(deviceKey());
    push.set({ enabled: false, daily: false, message: "Notifications off." });
    return;
  }
  if ((await api.requestPermissions()).receive !== "granted")
    throw Error("Allow notifications in Android settings.");
  if (saved) await saveDevice(saved.token, daily);
  else await api.register();
}
export async function startLive(
  firebase: FirebaseApp,
  user: string,
  refresh: (changed?: boolean) => void,
) {
  app = firebase;
  uid = user;
  const id = ++session;
  if (androidPush)
    void listenForPush(id).catch(() =>
      push.update((p) => ({ ...p, message: "Couldn’t start notifications." })),
    );
  async function listenForPush(id: number) {
    const saved = JSON.parse(localStorage.getItem(deviceKey()) || "null");
    const { PushNotifications: api } =
      await import("@capacitor/push-notifications");
    if (id !== session) return;
    const fail = () =>
      push.update((p) => ({
        ...p,
        message: "Registration failed. Try enabling notifications again.",
      }));
    const handles = await Promise.all([
      api.addListener("registration", ({ value }) => {
        if (session === id) void saveDevice(value, get(push).daily).catch(fail);
      }),
      api.addListener("registrationError", fail),
      api.addListener("pushNotificationReceived", (n) => {
        if (session === id)
          push.update((p) => ({ ...p, message: n.body || "New notification" }));
      }),
    ]);
    if (id !== session) {
      handles.forEach((h) => void h.remove());
      return;
    }
    handlers = handles;
    if (
      saved &&
      (await api.checkPermissions()).receive === "granted" &&
      id === session
    ) {
      push.set({ enabled: true, daily: saved.daily, message: "" });
      void api.register().catch(fail);
    }
  }
  if (firebase.options.projectId === "demo-attune") return;
  const { getFirestore, doc, onSnapshot } = await import("firebase/firestore");
  if (id !== session) return;
  const db = getFirestore(firebase);
  let watched = "";
  stopUser = onSnapshot(
    doc(db, "users", user),
    { includeMetadataChanges: true },
    (s) => {
      if (s.metadata.fromCache || id !== session) return;
      const next = s.data()?.link || "";
      if (watched !== next) {
        stopPair();
        watched = next;
        if (next)
          stopPair = onSnapshot(
            doc(db, "pairs", next),
            { includeMetadataChanges: true },
            (r) => {
              if (!r.metadata.fromCache && session === id) refresh();
            },
            () => {
              if (session === id) refresh();
            },
          );
      }
      refresh(next !== get(link));
    },
    () => {
      if (session === id) refresh();
    },
  );
}
export function stopLive() {
  session++;
  app = undefined;
  uid = "";
  stopUser();
  stopPair();
  handlers.forEach((h) => void h.remove());
  handlers = [];
  link.set("");
  push.set({ enabled: false, daily: false, message: "" });
}
