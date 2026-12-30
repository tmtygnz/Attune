import { expect, test } from "bun:test";
import { direction } from "./direction";
test("first sync imports, uploads or asks before replacing records", () => {
  expect(direction("", "a", null)).toBe("pull");
  expect(direction("a", "", null)).toBe("push");
  expect(direction("a", "b", null)).toBe("conflict");
  expect(direction("", "", null)).toBe("same");
});
test("only the changed side wins automatically", () => {
  expect(direction("a", "a", "b")).toBe("same");
  expect(direction("a", "b", "a")).toBe("pull");
  expect(direction("a", "b", "b")).toBe("push");
  expect(direction("a", "b", "c")).toBe("conflict");
  expect(direction("a", "", "a")).toBe("conflict");
});
