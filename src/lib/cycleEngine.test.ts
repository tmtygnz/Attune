import { expect, test } from "bun:test";
import {
  buildCycleHistory,
  computeCycleStats,
  getActiveOpenPeriod,
  getDaySummary,
  type PeriodLog,
  type UserSettings,
} from "./cycleEngine";

const settings: UserSettings = {
  name: "Ley",
  defaultPeriodLength: 5,
  defaultCycleLength: 28,
  irregularMarked: false,
  onboarded: true,
};

test("cold-start (1 logged date) generates full 4-phase projected cycle", () => {
  const logs: PeriodLog[] = [{ id: "1", startDate: "2026-01-01" }];
  const stats = computeCycleStats(logs, settings, "2026-01-03");
  expect(stats.loggedCyclesCount).toBe(1);
  expect(stats.averageCycleLength).toBe(29);
  expect(stats.confidence).toBe("Low");
  expect(stats.nextPeriodWindow).toBeTruthy();

  // Day 1: confirmed start (menstrual)
  expect(getDaySummary("2026-01-01", logs, settings, stats)).toMatchObject({
    cycleDay: 1,
    phase: "menstrual",
    confirmed: true,
  });
  // Day 3: predicted menstrual (no end logged yet)
  expect(getDaySummary("2026-01-03", logs, settings, stats)).toMatchObject({
    cycleDay: 3,
    phase: "menstrual",
    confirmed: false,
  });
  // Day 8: follicular
  expect(getDaySummary("2026-01-08", logs, settings, stats)).toMatchObject({
    cycleDay: 8,
    phase: "follicular",
  });
  // Day 15: ovulation window
  expect(getDaySummary("2026-01-15", logs, settings, stats)).toMatchObject({
    cycleDay: 15,
    phase: "ovulation",
    isFertileWindow: true,
  });
  // Day 24: luteal
  expect(getDaySummary("2026-01-24", logs, settings, stats)).toMatchObject({
    cycleDay: 24,
    phase: "luteal",
    nextPhase: "menstrual",
  });
});

test("multi-cycle irregular history calculates variance and flags Irregular", () => {
  const logs: PeriodLog[] = [
    { id: "4", startDate: "2026-04-03" }, // +36d
    { id: "3", startDate: "2026-02-26" }, // +30d
    { id: "2", startDate: "2026-01-27" }, // +26d
    { id: "1", startDate: "2026-01-01" },
  ];
  const stats = computeCycleStats(logs, settings, "2026-04-10");
  expect(stats.isIrregular).toBe(true);
  expect(stats.shortestCycleLength).toBe(26);
  expect(stats.longestCycleLength).toBe(36);
  expect(stats.spread).toBe(10);
  expect(stats.stdDev).toBeGreaterThan(0);
  expect(stats.confidence).toBe("Low");
  expect(stats.nextPeriodWindow?.start).toBe("2026-04-24");
  expect(stats.nextPeriodWindow?.end).toBe("2026-05-18");
  expect(stats.nextPeriodWindow?.countdownLabel).toBe("Expected in 14–38 days");
});

test("consistent intervals earn Moderate confidence at four and High at six", () => {
  const logs: PeriodLog[] = [
    { id: "5", startDate: "2026-04-24" }, // 28
    { id: "4", startDate: "2026-03-27" }, // 29
    { id: "3", startDate: "2026-02-26" }, // 28
    { id: "2", startDate: "2026-01-29" }, // 28
    { id: "1", startDate: "2026-01-01" },
  ];
  const stats = computeCycleStats(logs, settings, "2026-04-28");
  expect(stats.isIrregular).toBe(false);
  expect(stats.confidence).toBe("Moderate");
  const established = computeCycleStats(
    [
      { id: "7", startDate: "2026-06-19" },
      { id: "6", startDate: "2026-05-22" },
      ...logs,
    ],
    settings,
    "2026-06-23",
  );
  expect(established.confidence).toBe("High");
});

test("outliers affect the forecast but stay excluded from typical interval bounds", () => {
  const logs: PeriodLog[] = [
    { id: "4", startDate: "2026-06-01" }, // +95d outlier
    { id: "3", startDate: "2026-02-26" }, // +28d
    { id: "2", startDate: "2026-01-29" }, // +28d
    { id: "1", startDate: "2026-01-01" },
  ];
  const stats = computeCycleStats(logs, settings, "2026-06-05");
  expect(stats.shortestCycleLength).toBe(28);
  expect(stats.longestCycleLength).toBe(28);
  expect(stats.averageCycleLength).toBe(40);
  expect(stats.confidence).toBe("Low");
  const rows = buildCycleHistory(logs);
  expect(rows[1]!.isOutlier).toBe(true);
});

test("active open period detection works for recent start without end", () => {
  const logs: PeriodLog[] = [{ id: "1", startDate: "2026-05-10" }];
  expect(getActiveOpenPeriod(logs, "2026-05-12")?.id).toBe("1");
  expect(
    getActiveOpenPeriod(
      [{ id: "1", startDate: "2026-05-10", endDate: "2026-05-14" }],
      "2026-05-12",
    ),
  ).toBeNull();
});
