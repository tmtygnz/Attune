import { isMatch } from "date-fns";
import type { PeriodLog, UserSettings } from "./cycleEngine";
export type Payload = {
  settings: UserSettings;
  logs: PeriodLog[];
  checkIns: Record<string, string[]>;
  theme: "light" | "dark";
  care: { day: string; done: string[]; custom: string[] };
};
export const emptyCare = {
  day: "",
  done: [] as string[],
  custom: [] as string[],
};
export function snapshot({
  settings,
  logs,
  checkIns,
  theme,
  care,
}: Payload): Payload {
  return { settings, logs, checkIns, theme, care };
}
const date = (s: unknown) =>
  typeof s === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  isMatch(s, "yyyy-MM-dd");
const list = (x: unknown) =>
  Array.isArray(x) && x.every((t) => typeof t === "string" && t.trim());
export function parseData(raw: string, backup = false): Payload {
  const data = JSON.parse(raw);
  if (backup && data.version !== 1) throw Error("Unsupported backup");
  const {
    settings: s,
    logs,
    checkIns,
    theme,
    care = emptyCare,
  } = backup ? data.payload : data;
  if (
    !s ||
    (s.role !== undefined && s.role !== "self" && s.role !== "partner") ||
    typeof s.name !== "string" ||
    typeof s.onboarded !== "boolean" ||
    typeof s.irregularMarked !== "boolean" ||
    !Number.isInteger(s.defaultCycleLength) ||
    s.defaultCycleLength < 1 ||
    !Number.isInteger(s.defaultPeriodLength) ||
    s.defaultPeriodLength < 1 ||
    !["light", "dark"].includes(theme) ||
    !Array.isArray(logs) ||
    !checkIns ||
    typeof checkIns !== "object" ||
    Array.isArray(checkIns) ||
    !Object.entries(checkIns).every(([k, v]) => date(k) && list(v)) ||
    !list(care.custom) ||
    !list(care.done) ||
    !(care.day === "" || date(care.day))
  )
    throw Error("Invalid data");
  if (
    backup &&
    (!s.onboarded ||
      !s.name.trim() ||
      s.defaultCycleLength < 18 ||
      s.defaultCycleLength > 60)
  )
    throw Error("Invalid profile");
  const ids = new Set();
  for (const l of logs) {
    if (
      typeof l.id !== "string" ||
      !l.id ||
      ids.has(l.id) ||
      !date(l.startDate) ||
      (l.endDate != null && (!date(l.endDate) || l.endDate < l.startDate)) ||
      (l.note != null && typeof l.note !== "string")
    )
      throw Error("Invalid period");
    ids.add(l.id);
  }
  logs.sort((a: PeriodLog, b: PeriodLog) =>
    b.startDate.localeCompare(a.startDate),
  );
  return { settings: s, logs, checkIns, theme, care };
}
