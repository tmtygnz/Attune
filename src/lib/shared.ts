import { parseData, emptyCare, type Payload } from "./backup";
import { computeCycleStats, shiftIso } from "./cycleEngine";
import { makeTimeline, moods } from "./timeline";

export function sharedRecord(data: Payload) {
  const { name, defaultCycleLength, defaultPeriodLength, irregularMarked } =
    data.settings;
  return JSON.stringify({
    version: 1,
    payload: {
      settings: {
        name,
        defaultCycleLength,
        defaultPeriodLength,
        irregularMarked,
        onboarded: true,
      },
      logs: data.logs.map(({ id, startDate, endDate, note }) => ({
        id,
        startDate,
        endDate,
        note,
      })),
      checkIns: data.checkIns,
      theme: "light",
      care: emptyCare,
    },
  });
}
export function overlay(
  raw: string,
  role: "self" | "partner",
  privateData: Payload,
) {
  const shared = parseData(raw, true);
  return {
    ...shared,
    settings: { ...shared.settings, role },
    theme: privateData.theme,
    care: privateData.care,
  };
}
export function morning(data: Payload, date: string) {
  const { logs, settings, checkIns } = data;
  const yesterday = shiftIso(date, -1);
  const timeline = makeTimeline(
    logs,
    settings,
    computeCycleStats(logs, settings, date),
    checkIns,
    yesterday,
  );
  const today = timeline(date),
    later = timeline(shiftIso(date, 2));
  if (today.level == null)
    return "How are things today? Check in to build your mood forecast.";
  const mood = moods[Math.round(today.level)].toLowerCase();
  const shift =
    later.level === null
      ? 0
      : Math.round(later.level) - Math.round(today.level);
  return (
    "Estimated mood today: " +
    mood +
    ". " +
    (shift
      ? "It may feel " + (shift > 0 ? "brighter" : "lower") + " in two days."
      : "Check in to see how today compares.")
  );
}
