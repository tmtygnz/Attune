import { expect, test, mock } from "bun:test";
let disk: string | null = null;
let fail = false;
mock.module("@capacitor/preferences", () => ({
  Preferences: {
    get: async ({ key }: { key: string }) => ({
      value: key === "partner_cycle_v2" ? disk : null,
    }),
    set: async ({ value }: { value: string }) => {
      if (fail) throw Error("full");
      disk = value;
    },
  },
}));
const { cycleStore: store } = await import("./storage");
const { parseData, snapshot } = await import("./backup");
const flush = async () => {
  for (let i = 0; i < 100 && store.getState().saveStatus === "saving"; i++)
    await Bun.sleep(1);
};
test("unknown dates, failed save, retry, backup and deletion", async () => {
  const state = store.getState;
  await state().hydrate();
  fail = true;
  state().completeOnboarding({
    name: "Mia",
    cycleLength: 28,
    periodLength: 5,
    irregularMarked: false,
  });
  await flush();
  expect(state().saveStatus).toBe("error");
  expect(state().logs).toEqual([]);
  fail = false;
  state().retry();
  state().setCare({ day: "2026-01-01", done: ["Walk"], custom: ["Walk"] });
  state().toggleCheckIn("2026-01-01", "Tired");
  await flush();
  expect(state().saveStatus).toBe("saved");
  const backup = JSON.stringify({ version: 1, payload: snapshot(state()) });
  expect(parseData(disk!)).toEqual(parseData(backup, true));
  expect(() =>
    state().restore(backup.replace("2026-01-01", "2026-02-31")),
  ).toThrow();
  state().resetAllData();
  await flush();
  expect(parseData(disk!).care.done).toEqual([]);
  state().restore(backup);
  await flush();
  expect(parseData(disk!).care.done).toEqual(["Walk"]);
  expect(parseData(disk!).checkIns["2026-01-01"]).toEqual(["Tired"]);
});
