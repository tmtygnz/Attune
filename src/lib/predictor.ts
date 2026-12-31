import { forecast, literatureParams } from "./dochia.js";
import {
  diffDays,
  formatShort,
  shiftIso,
  type ConfidenceLevel,
  type CycleStats,
  type PeriodLog,
} from "./cycleEngine";

type NextPeriodWindow = NonNullable<CycleStats["nextPeriodWindow"]>;

export type DochiaPrediction = {
  averageCycleLength: number;
  confidence: ConfidenceLevel;
  confidenceReason: string;
  nextPeriodWindow: NextPeriodWindow;
};

export function predictWithDochia(
  logs: PeriodLog[],
  referenceDate: string,
  isIrregular: boolean,
): DochiaPrediction | null {
  if (!logs.length) return null;

  const starts = [...new Set(logs.map((log) => log.startDate))].sort();
  const latestStart = starts[starts.length - 1]!;
  const lengths: number[] = [];
  for (let i = 1; i < starts.length; i++) {
    lengths.push(diffDays(starts[i]!, starts[i - 1]!));
  }

  const currentDay = diffDays(referenceDate, latestStart) + 1;
  const result = forecast(lengths, currentDay, literatureParams());
  const wide = isIrregular || result.abstain;

  const centerDays = result.quantiles["0.5"];
  const start = shiftIso(latestStart, Math.round(result.quantiles[wide ? "0.05" : "0.1"]));
  const end = shiftIso(latestStart, Math.round(result.quantiles[wide ? "0.95" : "0.9"]));
  const expectedCenter = shiftIso(latestStart, Math.round(centerDays));

  const minDaysAway = diffDays(start, referenceDate);
  const maxDaysAway = diffDays(end, referenceDate);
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
    start === end ? formatShort(start) : `${formatShort(start)} – ${formatShort(end)}`;

  const width = diffDays(end, start);
  const confidence: ConfidenceLevel =
    wide || result.confidence === "new" || result.confidence === "learning"
      ? "Low"
      : result.confidence === "established" && width <= 7
        ? "High"
        : "Moderate";

  let confidenceReason: string;
  if (wide && isIrregular) {
    confidenceReason =
      "Irregular cycle history. Showing a wider predicted range.";
  } else if (wide) {
    confidenceReason =
      "Cycle history is too varied for a narrow estimate. Showing a wider predicted range.";
  } else if (result.confidence === "new") {
    confidenceReason =
      "Cold-start estimate using standard defaults until a second cycle is logged.";
  } else if (result.confidence === "learning") {
    confidenceReason = `Based on ${result.cycles_used} completed cycle${result.cycles_used === 1 ? "" : "s"}. Log a few more starts to sharpen predictions.`;
  } else if (confidence === "High") {
    confidenceReason = `Consistent across ${result.cycles_used} cycles.`;
  } else {
    confidenceReason = `Based on ${result.cycles_used} logged cycles.`;
  }

  return {
    averageCycleLength: Math.round(centerDays),
    confidence,
    confidenceReason,
    nextPeriodWindow: {
      start,
      end,
      expectedCenter,
      label,
      countdownLabel,
    },
  };
}
