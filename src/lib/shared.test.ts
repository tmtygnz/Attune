import { test, expect } from "bun:test";
import { morning, overlay, sharedRecord } from "./shared";
import { type Payload } from "./backup";
import { moodTag } from "./timeline";
const data: Payload = {
  settings: {
    role: "self",
    name: "Sam",
    defaultCycleLength: 28,
    defaultPeriodLength: 5,
    irregularMarked: false,
    onboarded: true,
  },
  logs: [{ id: "a", startDate: "2026-01-01", note: "first day" }],
  checkIns: {},
  theme: "dark",
  care: { day: "", done: [], custom: ["secret"] },
};
test("partner updates keep private preferences separate and retain shared notes", () => {
  const raw = sharedRecord(data);
  expect(raw).not.toContain("secret");
  const partner = overlay(raw, "partner", {
    ...data,
    theme: "light",
    care: { ...data.care, custom: ["partner task"] },
  });
  expect(partner.settings.role).toBe("partner");
  expect(partner.logs[0].note).toBe("first day");
  expect(sharedRecord(partner)).toBe(raw);
  partner.checkIns["2026-01-02"] = ["Cramps"];
  const owner = overlay(sharedRecord(partner), "self", data);
  expect(owner.checkIns).toEqual(partner.checkIns);
  expect(owner.care.custom).toEqual(["secret"]);
  expect(owner.theme).toBe("dark");
  expect(data.checkIns).toEqual({});
});
test("morning forecast waits for history and follows ratings", () => {
  expect(morning(data, "2026-01-05")).toContain("Check in");
  for (const level of [0, 4]) {
    const checkIns = Object.fromEntries(
      [1, 2, 3, 4].map((i) => ["2026-01-0" + i, [moodTag(level)]]),
    );
    expect(morning({ ...data, checkIns }, "2026-01-05")).toContain(
      level ? "great" : "very low",
    );
  }
});
