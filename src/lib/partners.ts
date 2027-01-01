import { cycleStore } from "./storage";
import { morning } from "./shared";
import { todayIso, shiftIso } from "./cycleEngine";
import { getAuth } from "firebase/auth";
import { writable, get } from "svelte/store";
import { Capacitor } from "@capacitor/core";
import type { FirebaseApp } from "firebase/app";
import type { PluginListenerHandle } from "@capacitor/core";
export const sharedGuide = writable("");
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
  const origin = session;
  const response = await partnerRequest(action, params);
  const result = (await response.json()) as {
    code?: string;
    expires?: number;
    error?: string;
  };
  if (origin !== session) throw Error("Account changed.");
  if (!response.ok) throw Error(result.error || "Partner service unavailable.");
  return result;
}
export const localAlerts =
  Capacitor.getPlatform() === "android" &&
  Capacitor.isPluginAvailable("LocalNotifications");
let queue = Promise.resolve(),
  timer: ReturnType<typeof setTimeout>;
const ids = Array.from({ length: 7 }, (_, i) => ({ id: 8400 + i }));
function refreshAlerts() {
  if (!localAlerts) return;
  clearTimeout(timer);
  queue = queue
    .then(async () => {
      const { LocalNotifications: api } =
        await import("@capacitor/local-notifications");
      await api.cancel({ notifications: ids });
      const data = cycleStore.getState();
      if (!uid || !get(push).daily || !data.settings.onboarded) return;
      const first = new Date();
      first.setHours(8, 0, 0, 0);
      const skip = first.getTime() <= Date.now() ? 1 : 0;
      const today = todayIso();
      await api.schedule({
        notifications: ids.map(({ id }, i) => {
          const at = new Date(first);
          at.setDate(first.getDate() + skip + i);
          return {
            id,
            title: "Your Attune morning",
            body: morning(data, shiftIso(today, skip + i)),
            schedule: { at },
          };
        }),
      });
    })
    .catch(() =>
      push.update((p) => ({
        ...p,
        message: "Couldn’t schedule morning alerts.",
      })),
    );
}
export async function toggleDaily() {
  const { LocalNotifications: api } =
    await import("@capacitor/local-notifications");
  const daily = !get(push).daily;
  if (daily && (await api.requestPermissions()).display !== "granted")
    throw Error("Allow notifications in Android settings.");
  localStorage.setItem(deviceKey() + ".daily", String(daily));
  push.update((p) => ({ ...p, daily, message: "" }));
  refreshAlerts();
  await queue;
}
function deviceKey() {
  return "attune.push." + uid;
}
async function saveDevice(token: string) {
  const id = session;
  await call("device", {
    token,
    enabled: true,
  });
  if (id !== session) return;
  localStorage.setItem(deviceKey(), JSON.stringify({ token }));
  push.update((p) => ({
    ...p,
    enabled: true,
    message: "Notifications enabled.",
  }));
}
export async function notifications(enabled: boolean) {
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
    push.update((p) => ({
      ...p,
      enabled: false,
      message: "Partner notifications off.",
    }));
    return;
  }
  if ((await api.requestPermissions()).receive !== "granted")
    throw Error("Allow notifications in Android settings.");
  if (saved) await saveDevice(saved.token);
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
  push.update((p) => ({
    ...p,
    daily: localStorage.getItem(deviceKey() + ".daily") === "true",
  }));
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
        if (session === id) void saveDevice(value).catch(fail);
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
      push.update((p) => ({ ...p, enabled: true }));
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
        sharedGuide.set("");
        watched = next;
        if (next)
          stopPair = onSnapshot(
            doc(db, "pairs", next),
            { includeMetadataChanges: true },
            (r) => {
              if (!r.metadata.fromCache && session === id && watched === next) {
                sharedGuide.set(r.data()?.guide === "enabled" ? next : "");
                refresh();
              }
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
  refreshAlerts();
  session++;
  app = undefined;
  uid = "";
  stopUser();
  stopPair();
  handlers.forEach((h) => void h.remove());
  handlers = [];
  sharedGuide.set("");
  link.set("");
  push.set({ enabled: false, daily: false, message: "" });
}

export function updateMornings() {
  if (localAlerts && get(push).daily) {
    clearTimeout(timer);
    timer = setTimeout(refreshAlerts, 450);
  }
}
cycleStore.subscribe((s, old) => {
  if (
    s.checkIns !== old.checkIns ||
    s.settings !== old.settings ||
    s.logs !== old.logs
  )
    updateMornings();
});

export async function partnerRequest(
  action: string,
  params: Record<string, unknown>,
  signal?: AbortSignal,
) {
  const current = app,
    origin = session;
  if (!current || !uid) throw Error("Please sign in again.");
  const endpoint = import.meta.env.VITE_PARTNER_WORKER_URL;
  if (!endpoint?.startsWith("https://"))
    throw Error(
      "Set VITE_PARTNER_WORKER_URL and rebuild to enable partner services.",
    );
  const token = await getAuth(current).currentUser?.getIdToken();
  if (!token || origin !== session) throw Error("Please sign in again.");
  const response = await fetch(endpoint, {
    method: "POST",
    signal,
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, ...params }),
  });
  if (origin !== session) throw Error("Account changed.");
  return response;
}
