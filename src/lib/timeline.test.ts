import { test, expect } from "bun:test";
import { makeTimeline, moodTag, toggleTag } from "./timeline";
import { computeCycleStats, shiftIso } from "./cycleEngine";
const settings = {
  name: "Sam",
  defaultCycleLength: 28,
  defaultPeriodLength: 5,
  irregularMarked: false,
  onboarded: true,
};
const logs = [{ id: "1", startDate: "2026-01-01" }];
const today = "2026-01-05";
const stats = computeCycleStats(logs, settings, today);
const make = (entries: Record<string, string[]>) =>
  makeTimeline(logs, settings, stats, entries, today);
test("dates remain selectable beyond two projected cycles", () => {
  const read = make({});
  expect(
    read(shiftIso("2026-01-01", stats.averageCycleLength * 100 + 19)).phase,
  ).toBe("luteal");
  expect(read("2025-12-31").phase).toBeNull();
});
test("mood and symptoms learn separately and only from prior entries", () => {
  const entries: Record<string, string[]> = {
    "2026-01-01": [moodTag(0), "Cramps"],
    "2026-01-02": [moodTag(0), "Cramps"],
    "2026-01-30": [moodTag(4)],
  };
  expect(make(entries)("2026-01-31").level).toBeNull();
  entries["2026-01-03"] = [moodTag(4), "No symptoms"];
  const read = make(entries);
  expect(read("2026-01-30").level!).toBeLessThan(read("2026-02-03").level!);
  expect(read("2026-01-30").likely).toEqual(["Cramps"]);
  expect(read("2026-01-30").advice).toContain("warm pack");
  expect(read("2026-02-06").level).toBeCloseTo(4 / 3);
  expect(read("2026-01-01").level).toBe(0);
});
test("editing daily ratings preserves symptoms and clears contradictory tags", () => {
  const tags = toggleTag(["Cramps", moodTag(0)], moodTag(3));
  expect(tags).toEqual(["Cramps", moodTag(3)]);
  expect(toggleTag(toggleTag(tags, "No symptoms"), "Tired")).toEqual([
    moodTag(3),
    "Tired",
  ]);
});
test("edits and removal refresh the forecast without changing phase or guessing mood from symptoms", () => {
  const entries: Record<string, string[]> = {
    "2026-01-01": [moodTag(2), "Cramps"],
    "2026-01-02": [moodTag(2), "Cramps"],
    [today]: ["Cramps"],
  };
  const forecast = () => make(entries)("2026-02-03");
  expect(forecast().symptomMarker).toBe(true);
  expect(forecast().level).toBeNull();
  entries[today] = [moodTag(4), "Cramps"];
  const high = forecast();
  entries[today] = [moodTag(0), "Cramps"];
  expect(forecast().level!).toBeLessThan(high.level!);
  expect(forecast().phase).toBe(high.phase);
  delete entries[today];
  expect(forecast().level).toBeNull();
  expect(forecast().symptomMarker).toBe(false);
});
