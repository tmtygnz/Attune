import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import type { Phase } from "../constants/theme";

export type PeriodLog = {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD (inclusive)
  note?: string;
};

export type UserSettings = {
  role?: "self" | "partner";
  name: string;
  defaultPeriodLength: number; // default 5
  defaultCycleLength: number; // default 28
  irregularMarked: boolean;
  onboarded: boolean;
};

export type ConfidenceLevel = "Low" | "Moderate" | "High";

export type CycleStats = {
  loggedCyclesCount: number;
  completedIntervals: number;
  averageCycleLength: number;
  averagePeriodLength: number;
  shortestCycleLength: number;
  longestCycleLength: number;
  spread: number;
  variance: number;
  stdDev: number;
  isIrregular: boolean;
  confidence: ConfidenceLevel;
  confidenceReason: string;
  /** Next expected period window (earliest to latest start date). */
  nextPeriodWindow: {
    start: string;
    end: string;
    expectedCenter: string;
    label: string;
    countdownLabel: string;
  } | null;
  /** Estimated ovulation center and ±2 day fertile window for current cycle. */
  ovulationWindow: {
    center: string;
    start: string;
    end: string;
    label: string;
  } | null;
};

export type DaySummary = {
  date: string;
  cycleDay: number | null;
  phase: Phase | null;
  confirmed: boolean;
  isPeriodStart: boolean;
  isPeriodEnd: boolean;
  isPredictedPeriod: boolean;
  isFertileWindow: boolean;
  phaseDurationDays: number | null;
  daysRemainingInPhase: number | null;
  nextPhase: Phase | null;
  daysUntilNextPhase: number | null;
  note?: string;
};

export type HistoryRow = {
  log: PeriodLog;
  periodDurationDays: number | null;
  cycleLengthDays: number | null;
  isOutlier: boolean;
};

const DEFAULT_PERIOD = 5;
const DEFAULT_CYCLE = 28;
const OUTLIER_MIN = 18;
const OUTLIER_MAX = 55;
const IRREGULAR_SPREAD_THRESHOLD = 6; // >5-7 days spread triggers irregular

export const todayIso = () => format(new Date(), "yyyy-MM-dd");

export const shiftIso = (date: string, days: number) =>
  format(addDays(parseISO(date), days), "yyyy-MM-dd");

export const diffDays = (later: string, earlier: string) =>
  differenceInCalendarDays(parseISO(later), parseISO(earlier));

export const formatShort = (date: string) => format(parseISO(date), "MMM d");

export const formatLong = (date: string) =>
  format(parseISO(date), "EEEE, MMMM d");

function sortLogsNewestFirst(logs: PeriodLog[]): PeriodLog[] {
  return [...logs].sort((a, b) => b.startDate.localeCompare(a.startDate));
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/**
 * Computes average, variance, standard deviation, shortest/longest,
 * irregularity flag, confidence tier, and next period/ovulation windows.
 */
export function computeCycleStats(
  logs: PeriodLog[],
  settings: UserSettings,
  referenceDate = todayIso(),
): CycleStats {
  const sorted = sortLogsNewestFirst(logs);
  const fallbackCycle = clamp(
    settings.defaultCycleLength || DEFAULT_CYCLE,
    18,
    60,
  );
  const fallbackPeriod = clamp(
    settings.defaultPeriodLength || DEFAULT_PERIOD,
    1,
    14,
  );

  // Extract raw intervals between consecutive starts (newest -> older)
  const rawIntervals: number[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const gap = diffDays(sorted[i]!.startDate, sorted[i + 1]!.startDate);
    if (gap > 0) rawIntervals.push(gap);
  }

  // Filter extreme outliers only when calculating "typical" pattern metrics
  const typicalIntervals = rawIntervals.filter(
    (d) => d >= OUTLIER_MIN && d <= OUTLIER_MAX,
  );
  const activeIntervals =
    typicalIntervals.length > 0 ? typicalIntervals : rawIntervals;

  const periodDurations = sorted
    .filter((l) => l.endDate && l.endDate >= l.startDate)
    .map((l) => diffDays(l.endDate!, l.startDate) + 1)
    .filter((d) => d >= 1 && d <= 21);

  const avgPeriod = periodDurations.length
    ? Math.round(
        periodDurations.reduce((a, b) => a + b, 0) / periodDurations.length,
      )
    : fallbackPeriod;

  let avgCycle = fallbackCycle;
  let shortest = fallbackCycle;
  let longest = fallbackCycle;
  let variance = 0;
  let stdDev = 0;

  if (activeIntervals.length >= 1) {
    const sum = activeIntervals.reduce((a, b) => a + b, 0);
    avgCycle = Math.round(sum / activeIntervals.length);
    shortest = Math.min(...activeIntervals);
    longest = Math.max(...activeIntervals);

    if (activeIntervals.length >= 2) {
      const mean = sum / activeIntervals.length;
      variance =
        activeIntervals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) /
        activeIntervals.length;
      stdDev = Math.round(Math.sqrt(variance) * 10) / 10;
      variance = Math.round(variance * 10) / 10;
    }
  }

  const spread = longest - shortest;
  const isIrregular =
    settings.irregularMarked || spread > IRREGULAR_SPREAD_THRESHOLD;

  // Confidence rating based on number of logged cycles and pattern stability
  let confidence: ConfidenceLevel = "Low";
  let confidenceReason =
    "Based on a single start date and standard cycle defaults.";

  if (activeIntervals.length === 0) {
    confidence = "Low";
    confidenceReason = settings.irregularMarked
      ? "Marked irregular with 1 logged start — showing a wider estimate window."
      : "Cold-start estimate using standard defaults until a second cycle is logged.";
  } else if (activeIntervals.length === 1) {
    confidence = "Low";
    confidenceReason =
      "Based on 1 completed cycle. Log a few more starts to sharpen predictions.";
  } else if (isIrregular) {
    confidence = "Low";
    confidenceReason = settings.irregularMarked
      ? `Marked irregular (${shortest}–${longest} days). Showing a flexible window.`
      : `Cycles vary by ${spread} days (${shortest}–${longest} days). Showing a wider predicted range.`;
  } else if (activeIntervals.length >= 4 && spread <= 4) {
    confidence = "High";
    confidenceReason = `Consistent across ${activeIntervals.length} cycles (${shortest}–${longest} days).`;
  } else {
    confidence = "Moderate";
    confidenceReason = `Based on ${activeIntervals.length} logged cycles (${shortest}–${longest} days).`;
  }

  const latest = sorted[0];
  let nextPeriodWindow: CycleStats["nextPeriodWindow"] = null;
  let ovulationWindow: CycleStats["ovulationWindow"] = null;

  if (latest) {
    const buffer =
      activeIntervals.length === 0
        ? settings.irregularMarked
          ? 4
          : 2
        : isIrregular
          ? Math.max(2, Math.round(stdDev))
          : activeIntervals.length < 3
            ? 2
            : 1;

    const minLen =
      activeIntervals.length >= 2 && isIrregular
        ? shortest
        : Math.max(OUTLIER_MIN, avgCycle - buffer);
    const maxLen =
      activeIntervals.length >= 2 && isIrregular
        ? longest
        : avgCycle + buffer;

    const winStart = shiftIso(latest.startDate, minLen);
    const winEnd = shiftIso(latest.startDate, maxLen);
    const center = shiftIso(latest.startDate, avgCycle);

    const minDaysAway = diffDays(winStart, referenceDate);
    const maxDaysAway = diffDays(winEnd, referenceDate);

    let countdownLabel: string;
    if (maxDaysAway < 0) {
      countdownLabel = `${Math.abs(maxDaysAway)} day${Math.abs(maxDaysAway) === 1 ? "" : "s"} past predicted window`;
    } else if (minDaysAway <= 0 && maxDaysAway >= 0) {
      countdownLabel = "Expected window is open now";
    } else if (minDaysAway === maxDaysAway) {
      countdownLabel = `Expected in ${minDaysAway} day${minDaysAway === 1 ? "" : "s"}`;
    } else {
      countdownLabel = `Expected in ${minDaysAway}–${maxDaysAway} days`;
    }

    const label =
      winStart === winEnd
        ? formatShort(winStart)
        : `${formatShort(winStart)} – ${formatShort(winEnd)}`;

    nextPeriodWindow = {
      start: winStart,
      end: winEnd,
      expectedCenter: center,
      label,
      countdownLabel,
    };

    // Ovulation centered at cycleLength - 14, with ±2 day fertile/ovulation window
    const ovOffset = clamp(avgCycle - 14, avgPeriod + 1, avgCycle - 3);
    const ovCenter = shiftIso(latest.startDate, ovOffset);
    const ovStart = shiftIso(latest.startDate, Math.max(avgPeriod + 1, ovOffset - 2));
    const ovEnd = shiftIso(latest.startDate, Math.min(avgCycle - 1, ovOffset + 2));

    ovulationWindow = {
      center: ovCenter,
      start: ovStart,
      end: ovEnd,
      label: `${formatShort(ovStart)} – ${formatShort(ovEnd)}`,
    };
  }

  return {
    loggedCyclesCount: sorted.length,
    completedIntervals: rawIntervals.length,
    averageCycleLength: avgCycle,
    averagePeriodLength: avgPeriod,
    shortestCycleLength: shortest,
    longestCycleLength: longest,
    spread,
    variance,
    stdDev,
    isIrregular,
    confidence,
    confidenceReason,
    nextPeriodWindow,
    ovulationWindow,
  };
}

type PhaseBounds = {
  phase: Phase;
  startDay: number; // 1-indexed inclusive
  endDay: number; // 1-indexed inclusive
};

function buildPhaseBounds(periodLen: number, cycleLen: number): PhaseBounds[] {
  const safeCycle = Math.max(18, cycleLen);
  const safePeriod = clamp(periodLen, 1, Math.max(1, safeCycle - 6));
  const ovCenter = clamp(safeCycle - 14, safePeriod + 2, safeCycle - 3);
  const ovStart = Math.max(safePeriod + 2, ovCenter - 2);
  const ovEnd = Math.min(safeCycle - 2, ovCenter + 2);

  const bounds: PhaseBounds[] = [
    { phase: "menstrual", startDay: 1, endDay: safePeriod },
  ];

  if (ovStart - 1 >= safePeriod + 1) {
    bounds.push({
      phase: "follicular",
      startDay: safePeriod + 1,
      endDay: ovStart - 1,
    });
  }

  bounds.push({ phase: "ovulation", startDay: ovStart, endDay: ovEnd });

  if (safeCycle >= ovEnd + 1) {
    bounds.push({
      phase: "luteal",
      startDay: ovEnd + 1,
      endDay: safeCycle,
    });
  }

  return bounds;
}

/**
 * Pure day lookup returning confirmed or predicted phase, cycle day,
 * phase duration, remaining days, and next upcoming phase.
 */
export function getDaySummary(
  date: string,
  logs: PeriodLog[],
  settings: UserSettings,
  precomputed?: CycleStats,
): DaySummary {
  const stats = precomputed ?? computeCycleStats(logs, settings, date);
  const sortedAsc = [...logs].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );

  if (sortedAsc.length === 0) {
    return {
      date,
      cycleDay: null,
      phase: null,
      confirmed: false,
      isPeriodStart: false,
      isPeriodEnd: false,
      isPredictedPeriod: false,
      isFertileWindow: false,
      phaseDurationDays: null,
      daysRemainingInPhase: null,
      nextPhase: null,
      daysUntilNextPhase: null,
    };
  }

  // Exact logged period covering this date?
  const exactLog = sortedAsc.find((l) => {
    const end = l.endDate ?? shiftIso(l.startDate, stats.averagePeriodLength - 1);
    return date >= l.startDate && date <= end;
  });

  // Note attached to a start date?
  const startMatch = sortedAsc.find((l) => l.startDate === date);
  const endMatch = sortedAsc.find((l) => l.endDate === date);

  // Find the logged cycle this date falls in or after
  let anchorLog: PeriodLog | null = null;
  let nextLog: PeriodLog | null = null;
  for (let i = 0; i < sortedAsc.length; i++) {
    const curr = sortedAsc[i]!;
    if (curr.startDate <= date) {
      anchorLog = curr;
      nextLog = sortedAsc[i + 1] ?? null;
    } else {
      break;
    }
  }

  // Before the earliest logged start date
  if (!anchorLog) {
    return {
      date,
      cycleDay: null,
      phase: null,
      confirmed: false,
      isPeriodStart: false,
      isPeriodEnd: false,
      isPredictedPeriod: false,
      isFertileWindow: false,
      phaseDurationDays: null,
      daysRemainingInPhase: null,
      nextPhase: null,
      daysUntilNextPhase: null,
    };
  }

  const rawDay = diffDays(date, anchorLog.startDate) + 1;
  const cycleLen = nextLog
    ? diffDays(nextLog.startDate, anchorLog.startDate)
    : stats.averageCycleLength;

  // Logged period length if end date exists, otherwise average/default
  const actualPeriodLen =
    anchorLog.endDate && anchorLog.endDate >= anchorLog.startDate
      ? diffDays(anchorLog.endDate, anchorLog.startDate) + 1
      : stats.averagePeriodLength;

  // For future dates beyond the latest logged cycle, wrap cleanly for prediction
  const isFutureProjectedCycle = !nextLog && rawDay > cycleLen;
  const effectiveCycleLen = isFutureProjectedCycle
    ? stats.averageCycleLength
    : Math.max(actualPeriodLen + 4, cycleLen);
  const effectiveDay = isFutureProjectedCycle
    ? ((rawDay - 1) % stats.averageCycleLength) + 1
    : rawDay;

  const bounds = buildPhaseBounds(
    isFutureProjectedCycle ? stats.averagePeriodLength : actualPeriodLen,
    effectiveCycleLen,
  );
  const activeBoundIndex = bounds.findIndex(
    (b) => effectiveDay >= b.startDay && effectiveDay <= b.endDay,
  );
  const activeBound = bounds[activeBoundIndex >= 0 ? activeBoundIndex : bounds.length - 1]!;
  const nextBound = bounds[(activeBoundIndex + 1) % bounds.length]!;

  const confirmed =
    !isFutureProjectedCycle &&
    !!exactLog &&
    (exactLog.endDate
      ? date >= exactLog.startDate && date <= exactLog.endDate
      : date === exactLog.startDate);

  const isPredictedPeriod =
    !confirmed &&
    (activeBound.phase === "menstrual" ||
      (!!stats.nextPeriodWindow &&
        date >= stats.nextPeriodWindow.start &&
        date <= stats.nextPeriodWindow.end));

  const phaseDurationDays = activeBound.endDay - activeBound.startDay + 1;
  const daysRemainingInPhase = Math.max(0, activeBound.endDay - effectiveDay);
  const daysUntilNextPhase = Math.max(1, activeBound.endDay - effectiveDay + 1);

  return {
    date,
    cycleDay: effectiveDay,
    phase: activeBound.phase,
    confirmed,
    isPeriodStart: !!startMatch,
    isPeriodEnd: !!endMatch,
    isPredictedPeriod,
    isFertileWindow: activeBound.phase === "ovulation",
    phaseDurationDays,
    daysRemainingInPhase,
    nextPhase: nextBound.phase,
    daysUntilNextPhase,
    note: startMatch?.note,
  };
}

/**
 * Returns whether there is currently an open (active) period without an end date
 * that started within the last 10 days.
 */
export function getActiveOpenPeriod(
  logs: PeriodLog[],
  referenceDate = todayIso(),
): PeriodLog | null {
  const sorted = sortLogsNewestFirst(logs);
  const latest = sorted[0];
  if (!latest || latest.endDate) return null;
  const daysSince = diffDays(referenceDate, latest.startDate);
  if (daysSince >= 0 && daysSince <= 10) return latest;
  return null;
}

/**
 * Builds chronological (newest-first) cycle history rows for the History / Patterns tab.
 */
export function buildCycleHistory(logs: PeriodLog[]): HistoryRow[] {
  const sorted = sortLogsNewestFirst(logs);
  return sorted.map((log, idx) => {
    const newer = idx > 0 ? sorted[idx - 1]! : null;
    const cycleLengthDays = newer
      ? diffDays(newer.startDate, log.startDate)
      : null;
    const periodDurationDays =
      log.endDate && log.endDate >= log.startDate
        ? diffDays(log.endDate, log.startDate) + 1
        : null;
    const isOutlier =
      cycleLengthDays !== null &&
      (cycleLengthDays < OUTLIER_MIN || cycleLengthDays > OUTLIER_MAX);
    return { log, periodDurationDays, cycleLengthDays, isOutlier };
  });
}
