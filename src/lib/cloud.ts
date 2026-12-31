import { updateMornings } from "./partners";
import { link, startLive, stopLive, notifications, push } from "./partners";
import { sharedRecord, overlay } from "./shared";
import { parseData, snapshot } from "./backup";
import {
  cycleStore,
  waitForSave,
  loadAccount,
  forgetPair,
  hasLegacyRecords,
} from "./storage";
import { direction } from "./direction";
import { saveAccess, selectCredentials } from "./credentials";
import { writable, get } from "svelte/store";

const env = (import.meta as ImportMeta & { env: Record<string, string> }).env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  authDomain:
    env.VITE_FIREBASE_AUTH_DOMAIN ||
    env.VITE_FIREBASE_PROJECT_ID + ".firebaseapp.com",
  appId: env.VITE_FIREBASE_APP_ID,
};
export const configured = Object.values(config).every(Boolean);
const marker = "attune.sync." + config.projectId;
const status = {
  email: "",
  busy: false,
  error: "",
  conflict: false,
  message: "",
};
export const cloud = writable({ ...status });
export const signedIn = writable(false);
export const checking = writable(true);
export const imports = writable(0);
let pending: string | undefined;
let active = "";
let timer: ReturnType<typeof setTimeout>;
let generation = 0;

async function init() {
  const sdk = await import("./firebase");
  const {
    initializeApp,
    initializeAuth,
    indexedDBLocalPersistence,
    getFirestore,
  } = sdk;
  const app = initializeApp(config);
  const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
  await auth.authStateReady();
  auth.onAuthStateChanged((user) => {
    if (active && user?.uid !== active) {
      stopLive();
      generation++;
      active = "";
      pending = undefined;
      signedIn.set(false);
      cloud.set({ ...status, error: "Your session changed. Sign in again." });
    }
  });
  return { ...sdk, auth, db: getFirestore(app) };
}
let client: ReturnType<typeof init> | undefined;
function connect() {
  return (client ??= init());
}
function patch(s: Partial<typeof status>) {
  cloud.update((v) => ({ ...v, ...s }));
}
function local() {
  const data = cycleStore.getState();
  return data.settings.onboarded
    ? JSON.stringify({ version: 1, payload: snapshot(data) })
    : "";
}
async function digest(raw: string) {
  if (!raw) return "";
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(raw),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => void sync(), 700);
}
function fail(e: unknown, google = false) {
  const code = (e as { code?: string })?.code;
  if (/database (default) does not exist/i.test(String(e))) {
    patch({
      busy: false,
      error:
        "Signed in. Sync needs a (default) Firestore database. Create it in Firebase, then tap Sync now.",
    });
    return;
  }
  const messages: Record<string, string> = {
    "auth/popup-blocked": "Allow pop-ups for Attune, then try again.",
    "auth/unauthorized-domain": "This site isn’t authorized for sign-in.",
    "auth/operation-not-allowed": "This sign-in provider isn’t enabled yet.",
    "auth/account-exists-with-different-credential":
      "Use your original sign-in method for this email.",
    "auth/missing-token": "Sign-in didn’t finish. Please try again.",
    "auth/invalid-credential": google
      ? "Google credential rejected. Check the Firebase project and OAuth client."
      : "Check your email and password.",
    "auth/email-already-in-use": "This email has an account. Try signing in.",
    "auth/weak-password": "Choose a stronger password.",
    "auth/too-many-requests": "Too many attempts. Please try later.",
    "auth/invalid-email": "Enter a valid email address.",
    "permission-denied": "Sync was denied. Check the Firestore rules.",
  };
  patch({
    busy: false,
    error:
      messages[code ?? ""] ??
      (google ? googleError(e) : undefined) ??
      "Couldn’t connect. Your local records are safe. Check your connection and try again.",
  });
}
function googleError(e: unknown) {
  const detail = String((e as Error)?.message ?? e);
  if (/timed out/i.test(detail))
    return "Google didn’t return a result. Try the alternate picker.";
  if (
    /developer_error|28444|\b10:|not configured|configuration error/i.test(
      detail,
    )
  )
    return "Google setup mismatch. Check this APK’s package and signing SHA-1 in Firebase.";
  if (/no credential|no account/i.test(detail))
    return "No Google account available. Check Google Play services and your device accounts.";
  if (/network/i.test(detail))
    return "Google couldn’t connect. Check your connection.";
  return "Google sign-in failed. Check the APK signing SHA-1 and Google provider settings.";
}
export async function login(
  email: string,
  password: string,
  mode: "create" | "login" | "reset" | "google" | "apple",
  alternate = false,
) {
  if (!configured || get(cloud).busy || active) return;
  const id = generation;
  cloud.set({ ...status, busy: true });
  try {
    const {
      auth,
      social,
      sendPasswordResetEmail,
      createUserWithEmailAndPassword,
      signInWithEmailAndPassword,
    } = await connect();
    if (id !== generation) return;
    if (mode === "reset") {
      await sendPasswordResetEmail(auth, email);
      patch({ busy: false, message: "Check your inbox for a reset link." });
      return;
    }
    const { user } =
      mode === "google" || mode === "apple"
        ? await social(auth, mode, alternate)
        : await (
            mode === "create"
              ? createUserWithEmailAndPassword
              : signInWithEmailAndPassword
          )(auth, email, password);
    if (id !== generation) {
      await auth.signOut();
      return;
    }
    await enter(user);
  } catch (e) {
    if (
      /cancel|popup-closed/i.test(
        String((e as { code?: string }).code) + String(e),
      )
    ) {
      cloud.set({
        ...status,
        error: "Sign-in didn’t finish. Try again or use email.",
      });
      return;
    }
    fail(e, mode === "google");
  }
}
async function enter(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
}) {
  const id = generation;
  const previous = JSON.parse(localStorage.getItem(marker) || "null");
  const returning = previous?.uid === user.uid;
  const migrate =
    returning ||
    (!previous &&
      (await hasLegacyRecords()) &&
      window.confirm(
        "Move existing local records into this account and sync them? Cancel to leave them separate.",
      ));
  await loadAccount(config.projectId + "." + user.uid, migrate);
  if (id !== generation || (await connect()).auth.currentUser?.uid !== user.uid)
    return;
  selectCredentials(config.projectId + "." + user.uid);
  if (!returning) {
    localStorage.setItem(marker, JSON.stringify({ uid: user.uid, base: null }));
  }
  active = user.uid;
  void startLive((await connect()).auth.app, user.uid, (changed) => {
    if (changed) {
      pending = undefined;
      patch({ conflict: false });
    }
    schedule();
  }).catch(() => {});
  patch({ email: user.email || user.displayName || "Signed in", busy: false });
  checking.set(true);
  signedIn.set(true);
  try {
    await sync();
    updateMornings();
  } finally {
    checking.set(false);
  }
}
export async function disconnect() {
  if (get(push).enabled) await notifications(false);
  stopLive();
  generation++;
  active = "";
  pending = undefined;
  signedIn.set(false);
  clearTimeout(timer);
  localStorage.removeItem(marker);
  cloud.set({ ...status });
  if (client) await (await client).auth.signOut();
}
export async function sync(choice?: "push" | "pull") {
  const state = get(cloud);
  if (!active || (!choice && state.conflict)) return;
  if (state.busy) {
    schedule();
    return;
  }
  const id = generation,
    uid = active;
  const current = () => id === generation && uid === active;
  patch({ busy: true, error: "", message: "" });
  try {
    const { db, auth, doc, runTransaction } = await connect();
    const info = JSON.parse(localStorage.getItem(marker) ?? "null");
    if (!current()) return;
    if (info?.uid !== uid || auth.currentUser?.uid !== uid)
      throw Error("Account changed");
    const ref = doc(db, "users", uid);
    const scope = get(link);
    const read = () => (scope ? sharedRecord(cycleStore.getState()) : local());
    const raw = read();
    const hash = await digest(raw);
    const result = await runTransaction(db, async (tx) => {
      const personal = await tx.get(ref);
      const next: string = personal.data()?.link || "";
      const target = next ? doc(db, "pairs", next) : ref;
      const remote = next ? await tx.get(target) : personal;
      const role =
        next && remote.data()?.owner === uid
          ? ("self" as const)
          : ("partner" as const);
      if (!current()) throw Error();
      const other: string = remote.data()?.records ?? "";
      if (other || next) {
        if (!other || typeof other !== "string")
          throw Error("Invalid snapshot");
        parseData(other, true);
      }
      const cloudHash = await digest(other);
      if (next !== scope || (info.scope && info.scope !== next))
        return { action: "switch", next, role, other, cloudHash };
      const action =
        choice && pending === cloudHash
          ? choice
          : direction(hash, cloudHash, info.base);
      if (action === "push") {
        if (!raw || !current()) throw Error();
        parseData(raw, true);
        if (next) tx.update(target, { records: raw });
        else tx.set(ref, { records: raw });
      }
      return { action, other, cloudHash, next, role };
    });
    if (!current()) return;
    if (result.action === "switch") {
      const account = config.projectId + "." + uid;
      const previous = scope || info.scope;
      if (previous !== result.next) await saveAccess(false);
      const personalData = cycleStore.getState();
      if (!current()) return;
      await loadAccount(
        account + (result.next ? ".pair." + result.next : ""),
        false,
      );
      if (!current()) return;
      link.set(result.next);
      if (previous && previous !== result.next)
        await forgetPair(account, previous);
      if (!current()) return;
      const cached = cycleStore.getState();
      if (
        result.next &&
        previous === result.next &&
        cached.settings.onboarded
      ) {
        patch({ busy: false });
        await sync();
        return;
      }
      if (result.other) {
        const payload = result.next
          ? overlay(
              result.other,
              result.role,
              cached.settings.onboarded ? cached : personalData,
            )
          : parseData(result.other, true);
        cycleStore.getState().restore(JSON.stringify({ version: 1, payload }));
        await waitForSave();
      }
      if (!current()) return;
      imports.update((n) => n + 1);
      pending = undefined;
      localStorage.setItem(
        marker,
        JSON.stringify({ uid, scope: result.next, base: result.cloudHash }),
      );
      patch({ busy: false, conflict: false, message: "Synced" });
      return;
    }
    if (result.action === "conflict") {
      pending = result.cloudHash;
      patch({ conflict: true, busy: false });
      return;
    }
    if (result.action === "pull") {
      if (!result.other) throw Error();
      if (info.base === null || choice) await saveAccess(false);
      if (!current()) return;
      if (read() !== raw) {
        patch({ busy: false });
        schedule();
        return;
      }
      cycleStore.getState().restore(
        scope
          ? JSON.stringify({
              version: 1,
              payload: overlay(
                result.other,
                result.role,
                cycleStore.getState(),
              ),
            })
          : result.other,
      );
      imports.update((n) => n + 1);
      await waitForSave();
      if (!current()) return;
    }
    pending = undefined;
    localStorage.setItem(
      marker,
      JSON.stringify({
        uid,
        scope,
        base: result.action === "pull" ? result.cloudHash : hash,
      }),
    );
    patch({
      busy: false,
      conflict: false,
      message: local() ? "Synced" : "Finish setup to start syncing.",
    });
    if (read() !== (result.action === "pull" ? result.other : raw)) schedule();
  } catch (e) {
    if (current()) fail(e);
  }
}
export async function startSync() {
  try {
    await resume();
  } finally {
    checking.set(false);
  }
}
async function resume() {
  if (!configured || cycleStore.getState().loadFailed) return;
  cycleStore.subscribe((s, old) => {
    if (active && s.saveStatus === "saved" && old.saveStatus !== "saved")
      schedule();
  });
  window.addEventListener("online", () => void sync());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      void sync();
      updateMornings();
    }
  });
  setInterval(() => {
    if (!document.hidden && navigator.onLine) void sync();
  }, 60000);
  try {
    const saved = localStorage.getItem(marker);
    if (!saved) return;
    patch({ busy: true });
    const { auth } = await connect();
    if (localStorage.getItem(marker) !== saved) return;
    const user = auth.currentUser;
    if (!user || user.uid !== JSON.parse(saved).uid) {
      patch({ busy: false, error: "Sign in again to resume sync." });
      return;
    }
    await enter(user);
  } catch (e) {
    fail(e);
  }
}
