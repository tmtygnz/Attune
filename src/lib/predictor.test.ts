import { expect, test } from "bun:test";
import {
  computeCycleStats,
  getDaySummary,
  shiftIso,
  todayIso,
  type PeriodLog,
  type UserSettings,
} from "./cycleEngine";
import { predictWithDochia } from "./predictor";

const settings: UserSettings = {
  name: "Ley",
  defaultPeriodLength: 5,
  defaultCycleLength: 28,
  irregularMarked: false,
  onboarded: true,
};

test("dochia predictor returns null for empty logs", () => {
  expect(predictWithDochia([], "2026-12-31", false)).toBeNull();
  const stats = computeCycleStats([], settings, "2026-12-31");
  expect(stats.nextPeriodWindow).toBeNull();
  expect(stats.confidence).toBe("Low");
});

test("dochia predictor returns a window for one log", () => {
  const logs: PeriodLog[] = [{ id: "1", startDate: "2026-12-01" }];
  const prediction = predictWithDochia(logs, "2026-12-31", false);
  expect(prediction).not.toBeNull();
  expect(prediction!.confidence).toBe("Low");
  expect(prediction!.nextPeriodWindow.start < prediction!.nextPeriodWindow.end).toBe(true);
  expect(prediction!.averageCycleLength).toBeGreaterThan(0);
});

test("overdue period stays late instead of wrapping into a new cycle", () => {
  const today = todayIso();
  const logs: PeriodLog[] = [{ id: "1", startDate: shiftIso(today, -40) }];
  const stats = computeCycleStats(logs, settings, today);
  const summary = getDaySummary(shiftIso(today, -1), logs, settings, stats);
  expect(summary.cycleDay).toBe(40);
  expect(summary.phase).toBe("luteal");
  expect(summary.isPredictedPeriod).toBe(false);
});

test("dochia window for three logged starts ends January 2027", () => {
  const logs: PeriodLog[] = [
    { id: "1", startDate: "2026-10-23" },
    { id: "2", startDate: "2026-11-22" },
    { id: "3", startDate: "2026-12-26" },
  ];
  const stats = computeCycleStats(logs, settings, "2026-12-31");
  expect(stats.nextPeriodWindow?.start).toBe("2027-01-23");
  expect(stats.nextPeriodWindow?.end).toBe("2027-01-31");
});
