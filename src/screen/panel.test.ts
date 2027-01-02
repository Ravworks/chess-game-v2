import { expect, test } from "vitest";
import { barLengths } from "./panel.ts";

test("AC-3.7: a better score has a longer bar, also below zero", () => {
  expect(barLengths([0.05, 0.05, 0.05], true)).toEqual([1, 1, 1]);
  expect(barLengths([9, 3, 0], false)).toEqual([1, 0.4, 0.1]);
  expect(barLengths([-2, -3, -5], false)).toEqual([1, 0.75, 0.25]);
  expect(barLengths([0, 0, 0], false)).toEqual([1, 1, 1]);
  const mate = Number.POSITIVE_INFINITY;
  expect(barLengths([mate, 2, -mate], false)).toEqual([1, 1, 0]);
});
