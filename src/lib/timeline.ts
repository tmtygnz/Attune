import {
  diffDays,
  getDaySummary,
  type CycleStats,
  type PeriodLog,
  type UserSettings,
} from "./cycleEngine";
import type { Phase } from "../constants/theme";

export const minimumRatings = 3;
export const moods = ["Very low", "Low", "Okay", "Good", "Great"];
export const symptoms: Record<Phase, string[]> = {
  menstrual: ["Cramps", "Back pain", "Tired", "Headache"],
  follicular: ["Energetic", "Calm", "Headache", "Tired"],
  ovulation: ["Pelvic discomfort", "Bloating", "Energetic", "Headache"],
  luteal: [
    "Bloating",
    "Cravings",
    "Anxious",
    "Moody",
    "Low energy",
    "Breast tenderness",
  ],
};
export const moodTag = (level: number) => "Mood · " + moods[level];
const rating = (tags: string[]) =>
  moods.findIndex((_, i) => tags.includes(moodTag(i)));
export function toggleTag(tags: string[], tag: string) {
  if (tags.includes(tag)) return tags.filter((t) => t !== tag);
  if (rating([tag]) >= 0) return [...tags.filter((t) => rating([t]) < 0), tag];
  if (tag === "No symptoms")
    return [...tags.filter((t) => rating([t]) >= 0), tag];
  return [...tags.filter((t) => t !== "No symptoms"), tag];
}
const help: Record<string, string> = {
  Cramps: "Ask if she’d like a warm pack and some quiet time.",
  Tired: "Offer to handle dinner so she can rest.",
  "Low energy": "Take one task off her list and keep plans flexible.",
  Headache: "Offer a quiet room and take care of the next errand.",
  Anxious: "Ask if she wants company, help with a task, or space.",
  Cravings: "Ask what sounds good and pick it up for her.",
  "Back pain": "Offer to handle lifting or carrying today.",
  Bloating: "Keep plans flexible and let her choose what feels comfortable.",
  Energetic: "Invite her on a walk or suggest something she enjoys.",
};
export function makeTimeline(
  logs: PeriodLog[],
  settings: UserSettings,
  stats: CycleStats,
  checkIns: Record<string, string[]>,
  today: string,
) {
  const summary = (date: string) => getDaySummary(date, logs, settings, stats);
  const position = (d: ReturnType<typeof summary>) =>
    1 - ((d.daysRemainingInPhase ?? 0) + 0.5) / (d.phaseDurationDays || 1);
  const history = Object.entries(checkIns)
    .filter(([date, tags]) => date <= today && tags.length)
    .map(([date, tags]) => {
      const d = summary(date);
      return {
        date,
        phase: d.phase,
        pos: position(d),
        tags,
        level: rating(tags),
        weight: 2 ** (-diffDays(today, date) / 120),
      };
    });
  const ratings = history.filter((row) => row.level >= 0);
  const baseline =
    ratings.reduce((sum, row) => sum + row.level, 0) /
    Math.max(1, ratings.length);
  return (date: string) => {
    const d = summary(date);
    const phase = d.phase;
    const tags = date <= today ? (checkIns[date] ?? []) : [];
    const actual = rating(tags);
    let sum = 0,
      total = 0,
      count = 0,
      days = 0,
      weight = 0;
    const freq = new Map<string, number>();
    if (phase && date > today)
      for (const row of history) {
        if (row.phase !== phase) continue;
        const w = row.weight / (1 + 8 * (row.pos - position(d)) ** 2);
        if (row.level >= 0) {
          sum += row.level * w;
          total += w;
          count++;
        }
        const reported = row.tags.filter((t) => rating([t]) < 0);
        if (!reported.length) continue;
        days++;
        weight += w;
        for (const tag of reported)
          if (tag !== "No symptoms") freq.set(tag, (freq.get(tag) ?? 0) + w);
      }
    // Two baseline observations temper sparse phase data. Reduce phase influence with distance.
    const horizon = Math.max(
      1,
      diffDays(date, today) / stats.averageCycleLength,
    );
    const prior = 2 * horizon;
    const level =
      actual >= 0
        ? actual
        : date > today && phase && ratings.length >= minimumRatings
          ? (sum + prior * baseline) / (total + prior)
          : null;
    const likely =
      days >= 3
        ? [...freq]
            .filter(([, v]) => v > 0 && v >= weight * 0.5)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 2)
            .map(([t]) => t)
        : [];
    const matching = [...tags, ...likely].find((t) => Object.hasOwn(help, t));
    return {
      ...d,
      level,
      count,
      likely,
      ratings: ratings.length,
      symptomMarker:
        date > today
          ? likely.length > 0
          : tags.some((t) => rating([t]) < 0 && t !== "No symptoms"),
      days,
      tags,
      advice: matching
        ? help[matching]
        : level !== null && level < 1.5
          ? "Ask what would make today easier and offer to take over a chore."
          : undefined,
    };
  };
}
export type TimelineDay = ReturnType<ReturnType<typeof makeTimeline>>;
