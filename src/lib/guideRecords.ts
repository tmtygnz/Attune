import type { Payload } from "./backup";
import { computeCycleStats, shiftIso } from "./cycleEngine";
import { makeTimeline, moods, minimumRatings } from "./timeline";

export const algorithm = `Attune uses calendar estimates, not measured hormones or a clinical model.
Cycle length is the rounded mean of gaps between starts, preferring gaps of 18–55 days, using all gaps if none qualify and the configured length if no gaps exist. Period length averages completed durations of 1–21 days or uses the configured default. The next start range uses the latest start plus the shortest and longest included intervals for irregular cycles with at least two intervals. Otherwise it uses a buffer around the mean. Use supplied dates and confidence first.
Day 1 is the period start. Phase estimates use logged or typical bleeding length, then follicular, estimated ovulation around cycle length minus 14 (roughly ±2 days), then luteal. Future cycles repeat the average length. Unlogged starts, irregularity and longer horizons increase uncertainty. The hormone curves are illustrations.
Mood uses ratings from 0 (very low) to 4 (great). After ${minimumRatings} ratings overall, Attune blends her all-time mean with same-phase ratings. Each weight is 2^(-age in days/120) divided by (1 + 8 times squared difference in relative phase position). The personal mean has weight 2 times max(1, days ahead/average cycle length). Symptoms are separate. After three symptom reports in that phase, up to two symptoms with at least half the weighted reports appear. Explicit no-symptom entries count, missing reports do not. Check-ins change mood, symptom and support suggestions, not cycle timing. These rules do not guarantee accuracy.`;

export function guideRecords(
  { settings, logs, checkIns }: Pick<Payload, "settings" | "logs" | "checkIns">,
  today: string,
) {
  const stats = computeCycleStats(logs, settings, today);
  const read = makeTimeline(logs, settings, stats, checkIns, today);
  const current = read(today);
  const win = stats.nextPeriodWindow;
  const periods = logs
    .filter((l) => l.startDate <= today)
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
    .slice(0, 12);
  const entries = Object.entries(checkIns)
    .filter(([date, tags]) => date <= today && tags.length)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 60);
  const lines = [
    "Snapshot · " + today,
    "Typical cycle / period (days) · " +
      stats.averageCycleLength +
      " / " +
      stats.averagePeriodLength,
    "Irregular · " + (stats.isIrregular ? "yes" : "no"),
    "Confidence · " + stats.confidence + " · " + stats.confidenceReason,
    "Estimated start window · " +
      (win ? win.start + " to " + win.end : "unknown"),
    "Estimated phase today · " +
      (current.phase ? current.phase + ", day " + current.cycleDay : "unknown"),
    "Mood ratings on file · " + current.ratings,
    "",
    "Recent periods (up to 12)",
    ...periods.map((l) => l.startDate + " to " + (l.endDate ?? "end unknown")),
    "",
    "Recent check-ins (up to 60)",
    ...entries.map(
      ([date, tags]) => date + " · " + JSON.stringify(tags).slice(0, 240),
    ),
  ];
  if (current.phase) {
    lines.push("", "Next seven days · estimates");
    for (let i = 1; i <= 7; i++) {
      const d = read(shiftIso(today, i));
      lines.push(
        [
          d.date,
          d.phase,
          "day " + d.cycleDay,
          d.level === null ? null : "mood " + moods[Math.round(d.level)],
          ...d.likely,
        ]
          .filter(Boolean)
          .join(" · "),
      );
    }
  }
  return lines.join("\n");
}
