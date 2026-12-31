import { readable, derived } from "svelte/store";
import { cycleStore } from "./storage";
import { computeCycleStats, todayIso } from "./cycleEngine";
import { makeTimeline } from "./timeline";
import { Capacitor } from "@capacitor/core";
import { Haptics } from "@capacitor/haptics";
export const data = readable(cycleStore.getState(), (set) => {
  set(cycleStore.getState());
  return cycleStore.subscribe(set);
});
export const personal = derived(data, (s) => s.settings.role === "self");
export const today = readable(todayIso(), (set) => {
  const refresh = () => set(todayIso());
  const timer = setInterval(refresh, 30000);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", refresh);
  };
});
export const stats = derived([data, today], ([s, now]) =>
  computeCycleStats(s.logs, s.settings, now),
);
export const timeline = derived([data, stats, today], ([s, a, now]) =>
  makeTimeline(s.logs, s.settings, a, s.checkIns, now),
);
export function touch() {
  if (
    Capacitor.isNativePlatform() &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    void Haptics.selectionChanged().catch(() => {});
}
