import { toggleTag } from "./timeline";
import { Preferences } from "@capacitor/preferences";
const AsyncStorage = {
  getItem: async (key: string) => (await Preferences.get({ key })).value,
  setItem: (key: string, value: string) => Preferences.set({ key, value }),
  removeItem: (key: string) => Preferences.remove({ key }),
};
import { createStore as create } from "zustand/vanilla";
import {
  diffDays,
  shiftIso,
  todayIso,
  type PeriodLog,
  type UserSettings,
} from "./cycleEngine";

const legacyKey = "partner_cycle_v2";
let storageKey = legacyKey;

export async function hasLegacyRecords() {
  return (
    storageKey === legacyKey &&
    cycleStore.getState().settings.onboarded &&
    !!(await AsyncStorage.getItem(legacyKey))
  );
}
export async function loadAccount(uid: string, migrate: boolean) {
  await writes;
  const key = legacyKey + "." + uid;
  let raw = await AsyncStorage.getItem(key);
  if (!raw && migrate) {
    raw = await AsyncStorage.getItem(legacyKey);
    if (raw) {
      parseData(raw);
      await AsyncStorage.setItem(key, raw);
      await AsyncStorage.removeItem(legacyKey);
    }
  }
  const records = raw ? parseData(raw) : cycleStore.getInitialState();
  storageKey = key;
  cycleStore.setState({
    ...snapshot(records),
    hydrated: true,
    saveStatus: "idle",
  });
}

import {
  parseData,
  snapshot,
  emptyCare,
  type Payload as PersistedPayload,
} from "./backup";

const DEFAULT_SETTINGS: UserSettings = {
  name: "",
  defaultPeriodLength: 5,
  defaultCycleLength: 28,
  irregularMarked: false,
  onboarded: false,
};

export type SymptomPattern = {
  tag: string;
  count: number;
  avgCycleDay: number | null;
};

type AppState = PersistedPayload & {
  hydrated: boolean;
  loadFailed: boolean;
  saveStatus: "idle" | "saving" | "saved" | "error";
  retry: () => void;
  restoreLog: (log: PeriodLog) => void;
  restore: (raw: string) => void;
  setCare: (care: PersistedPayload["care"]) => void;
  hydrate: () => Promise<void>;
  completeOnboarding: (payload: {
    name: string;
    lastStartDate?: string;
    lastEndDate?: string;
    unknownEnd?: boolean;
    periodLength: number;
    cycleLength: number;
    irregularMarked: boolean;
  }) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  setTheme: (theme: "light" | "dark") => void;
  logPeriodStart: (startDate: string, note?: string) => void;
  logPeriodEnd: (logId: string, endDate: string) => void;
  updateLog: (id: string, patch: Partial<Omit<PeriodLog, "id">>) => void;
  deleteLog: (id: string) => void;
  toggleCheckIn: (date: string, tag: string) => void;
  loadDemoHistory: () => void;
  resetAllData: () => void;
};

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

let revision = 0;
let writes = Promise.resolve();
export async function waitForSave() {
  await writes;
  if (cycleStore.getState().saveStatus === "error")
    throw Error("Local save failed");
}
function persist() {
  const key = storageKey;
  const current = ++revision;
  const raw = JSON.stringify(snapshot(cycleStore.getState()));
  cycleStore.setState({ saveStatus: "saving" });
  writes = writes.then(async () => {
    try {
      await AsyncStorage.setItem(key, raw);
      if (current === revision) cycleStore.setState({ saveStatus: "saved" });
    } catch {
      if (current === revision) cycleStore.setState({ saveStatus: "error" });
    }
  });
}

export function analyzeSymptomPatterns(
  checkIns: Record<string, string[]>,
  logs: PeriodLog[],
): SymptomPattern[] {
  const sortedAsc = [...logs].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );
  const buckets = new Map<string, { count: number; days: number[] }>();

  for (const [date, tags] of Object.entries(checkIns)) {
    let anchor: PeriodLog | null = null;
    for (const log of sortedAsc) {
      if (log.startDate <= date) anchor = log;
      else break;
    }
    const cycleDay = anchor ? diffDays(date, anchor.startDate) + 1 : null;

    for (const tag of tags) {
      const entry = buckets.get(tag) ?? { count: 0, days: [] };
      entry.count += 1;
      if (cycleDay !== null && cycleDay >= 1 && cycleDay <= 60) {
        entry.days.push(cycleDay);
      }
      buckets.set(tag, entry);
    }
  }

  return Array.from(buckets.entries())
    .map(([tag, info]) => ({
      tag,
      count: info.count,
      avgCycleDay: info.days.length
        ? Math.round(info.days.reduce((a, b) => a + b, 0) / info.days.length)
        : null,
    }))
    .sort((a, b) => b.count - a.count);
}

export const cycleStore = create<AppState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  logs: [],
  checkIns: {},
  theme: "light",
  hydrated: false,
  loadFailed: false,
  saveStatus: "idle",
  care: emptyCare,
  retry: persist,
  setCare: (care) => {
    set({ care });
    persist();
  },
  restore: (raw) => {
    set(parseData(raw, true));
    persist();
  },
  restoreLog: (log) => {
    const logs = get().logs;
    if (logs.some((l) => l.id === log.id || l.startDate === log.startDate))
      return;
    set({
      logs: [...logs, log].sort((a, b) =>
        b.startDate.localeCompare(a.startDate),
      ),
    });
    persist();
  },

  hydrate: async () => {
    set({ loadFailed: false });
    try {
      const raw = await AsyncStorage.getItem(storageKey);
      const previous = await AsyncStorage.getItem("attune.design.v1");
      if (previous) {
        const old = JSON.parse(previous);
        const original = JSON.parse(raw || "{}") as Partial<PersistedPayload>;
        const date = (day: number) =>
          new Date(day * 86400000).toISOString().slice(0, 10);
        const onboarded = old.view === "today";
        const logs = old.hist
          .map(([start, end, unknown]: [number, number | null, boolean]) => {
            const startDate = date(start);
            const prior = original.logs?.find((l) => l.startDate === startDate);
            return {
              id: makeId(),
              ...prior,
              startDate,
              endDate: end == null ? undefined : date(end),
              note: unknown ? "end unknown" : prior?.note,
            };
          })
          .reverse();
        const checkIns = onboarded ? { ...original.checkIns } : {};
        if (old.sym?.length)
          checkIns[todayIso()] = [
            ...new Set<string>([...(checkIns[todayIso()] || []), ...old.sym]),
          ];
        const imported: PersistedPayload = {
          care: emptyCare,
          settings: {
            ...DEFAULT_SETTINGS,
            ...original.settings,
            name: old.name,
            defaultCycleLength: Number(old.len) || 28,
            irregularMarked: old.reg !== "Regular",
            onboarded,
          },
          logs,
          checkIns,
          theme: old.dark ? "dark" : "light",
        };
        await AsyncStorage.setItem(storageKey, JSON.stringify(imported));
        await AsyncStorage.removeItem("attune.design.v1");
        set({ ...imported, hydrated: true });
        return;
      }
      if (raw) {
        set({ ...parseData(raw), hydrated: true });
        return;
      }
    } catch {
      set({ loadFailed: true });
      return;
    }
    set({ hydrated: true });
  },

  completeOnboarding: ({
    name,
    lastStartDate,
    lastEndDate,
    unknownEnd,
    periodLength,
    cycleLength,
    irregularMarked,
  }) => {
    const newSettings: UserSettings = {
      role: get().settings.role,
      name: name.trim(),
      defaultPeriodLength: periodLength || 5,
      defaultCycleLength: cycleLength || 28,
      irregularMarked,
      onboarded: true,
    };
    const newLogs: PeriodLog[] = lastStartDate
      ? [
          {
            id: makeId(),
            startDate: lastStartDate,
            endDate: lastEndDate,
            note: unknownEnd ? "end unknown" : undefined,
          },
        ]
      : [];
    set({ settings: newSettings, logs: newLogs });
    persist();
  },

  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    persist();
  },

  setTheme: (theme) => {
    set({ theme });
    persist();
  },

  logPeriodStart: (startDate, note) => {
    const existing = get().logs.find((l) => l.startDate === startDate);
    let logs: PeriodLog[];
    if (existing) {
      logs = get().logs.map((l) =>
        l.id === existing.id ? { ...l, note: note ?? l.note } : l,
      );
    } else {
      logs = [{ id: makeId(), startDate, note }, ...get().logs].sort((a, b) =>
        b.startDate.localeCompare(a.startDate),
      );
    }
    set({ logs });
    persist();
  },

  logPeriodEnd: (logId, endDate) => {
    const logs = get().logs.map((l) =>
      l.id === logId && endDate >= l.startDate ? { ...l, endDate } : l,
    );
    set({ logs });
    persist();
  },

  updateLog: (id, patch) => {
    const logs = get()
      .logs.map((l) => (l.id === id ? { ...l, ...patch } : l))
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
    set({ logs });
    persist();
  },

  deleteLog: (id) => {
    const logs = get().logs.filter((l) => l.id !== id);
    set({ logs });
    persist();
  },

  toggleCheckIn: (date, tag) => {
    const current = get().checkIns[date] ?? [];
    const nextTags = toggleTag(current, tag);
    const checkIns = { ...get().checkIns };
    if (nextTags.length === 0) delete checkIns[date];
    else checkIns[date] = nextTags;
    set({ checkIns });
    persist();
  },

  loadDemoHistory: () => {
    const today = todayIso();
    const demoLogs: PeriodLog[] = [
      { id: "demo-1", startDate: shiftIso(today, -3) },
      {
        id: "demo-2",
        startDate: shiftIso(today, -31),
        endDate: shiftIso(today, -27),
      },
      {
        id: "demo-3",
        startDate: shiftIso(today, -60),
        endDate: shiftIso(today, -56),
      },
      {
        id: "demo-4",
        startDate: shiftIso(today, -88),
        endDate: shiftIso(today, -84),
      },
      {
        id: "demo-5",
        startDate: shiftIso(today, -118),
        endDate: shiftIso(today, -113),
      },
    ];
    const demoCheckIns: Record<string, string[]> = {
      [today]: ["Cramps", "Fatigue"],
      [shiftIso(today, -2)]: ["Fatigue", "Cravings"],
      [shiftIso(today, -30)]: ["Cramps", "Fatigue"],
      [shiftIso(today, -31)]: ["Headache", "Cramps"],
      [shiftIso(today, -59)]: ["Fatigue", "Bloating"],
      [shiftIso(today, -18)]: ["Energetic", "Calm"],
      [shiftIso(today, -46)]: ["Energetic"],
    };
    const settings: UserSettings = {
      ...get().settings,
      name: get().settings.name || "Ley",
      defaultPeriodLength: 5,
      defaultCycleLength: 29,
      irregularMarked: false,
      onboarded: true,
    };
    set({ settings, logs: demoLogs, checkIns: demoCheckIns });
    persist();
  },

  resetAllData: () => {
    set({
      settings: DEFAULT_SETTINGS,
      logs: [],
      checkIns: {},
      care: emptyCare,
    });
    persist();
  },
}));
export async function forgetPair(account: string, id: string) {
  await writes;
  await AsyncStorage.removeItem(legacyKey + "." + account + ".pair." + id);
}
