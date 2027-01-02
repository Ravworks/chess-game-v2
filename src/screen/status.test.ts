import { expect, test } from "vitest";
import { newGame } from "../rules/index.ts";
import { statusText } from "./status.ts";

test.each([
  [undefined, "White to move"],
  ["4k3/8/8/8/8/8/4R3/4K3 b - - 0 1", "Check. Black to move"],
  ["R6k/6pp/8/8/8/8/8/K7 b - - 0 1", "Checkmate. White wins"],
  ["7k/5Q2/8/8/8/8/8/K7 b - - 0 1", "Draw by stalemate"],
  ["7k/8/8/8/8/8/8/K7 w - - 0 1", "Draw: too little material to checkmate"],
  ["7k/8/8/8/8/8/8/KR6 w - - 100 80", "Draw: 50 moves without a capture or pawn move"],
])("AC-2.7, AC-2.9: the screen says what the game %s is like", (fen, text) => {
  expect(statusText(newGame(fen))).toBe(text);
});

// A repetition needs moves, so it is written out here.
test("AC-2.9: the screen says when a position came three times", () => {
  expect(
    statusText({ ...newGame(), ending: { result: "draw", reason: "repetition" } }),
  ).toBe("Draw: same position three times");
});

test("AC-4.7: a paused game says so", () => {
  expect(statusText(newGame(), undefined, true)).toBe("Paused. White to move");
});
