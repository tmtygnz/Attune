import { expect, test } from "bun:test";
import { guideRecords } from "./guideRecords";
test("Guide snapshot includes actual calculations and omits identifiers, notes and future entries", () => {
  const data = guideRecords(
    {
      settings: {
        onboarded: true,
        name: "Private Name",
        defaultPeriodLength: 5,
        defaultCycleLength: 28,
        irregularMarked: false,
      },
      logs: [
        { id: "private-id", startDate: "2026-01-01", note: "private note" },
      ],
      checkIns: {
        "2026-01-02": ["Mood · Good", "Cramps"],
        "2026-01-05": ["future tag"],
      },
    },
    "2026-01-02",
  );
  expect(data).toContain("2026-01-25 to 2026-02-05");
  expect(data).toContain("menstrual, day 2");
  expect(data).toContain("Cramps");
  expect(data).toContain("2026-01-09");
  expect(data).not.toMatch(/private|future tag/i);
});
