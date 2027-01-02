// The board follows the rules. Which moves are legal is tested in src/rules.
import { expect, test } from "@playwright/test";
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import {
  after,
  bothSides,
  centre,
  chosen,
  drag,
  expectShown,
  type Hand,
  handFor,
  marked,
  START,
  tap,
} from "./testing.ts";

let hand: Hand;

test.beforeEach(async ({ page, hasTouch }) => {
  await page.goto("/");
  await bothSides(page);
  ({ hand } = await handFor(page, hasTouch));
});

/** Taps through moves such as "e2e4 e7e5". */
async function playAll(page: Parameters<typeof tap>[1], moves: string) {
  for (const move of moves.split(" ")) {
    await tap(hand, page, move.slice(0, 2) as Square);
    await tap(hand, page, move.slice(2, 4) as Square);
  }
}

test("AC-2.1: only the side to move can move its pieces", async ({ page }) => {
  await drag(hand, page, "e7", "e5"); // black may not start
  await tap(hand, page, "e7");
  expect(await chosen(page)).toEqual([]);
  expect(await marked(page)).toEqual([]);
  await expectShown(page, START);
  await drag(hand, page, "e2", "e4");
  await drag(hand, page, "d2", "d4"); // not white twice
  await expectShown(page, after(["e2", "e4"]));
  await drag(hand, page, "e7", "e5");
  await expectShown(page, after(["e2", "e4"], ["e7", "e5"]));
});

test("AC-2.2: a chosen or dragged piece shows where it may go", async ({ page }) => {
  await tap(hand, page, "e2");
  expect(await marked(page)).toEqual(["e3 move", "e4 move"]);
  await tap(hand, page, "g1"); // another own piece switches
  expect(await chosen(page)).toEqual(["g1"]);
  expect(await marked(page)).toEqual(["f3 move", "h3 move"]);
  await tap(hand, page, "g1");
  expect(await marked(page)).toEqual([]);
  await playAll(page, "e2e4 d7d5");
  await tap(hand, page, "e4");
  expect(await marked(page)).toEqual(["d5 capture", "e5 move"]);
  // A dot on an empty square, and a ring around a piece that can be taken.
  await expect(page.locator('[data-on="e5"]')).toHaveAttribute(
    "r",
    `${settings.marks.dot}`,
  );
  await expect(page.locator('[data-on="d5"]')).toHaveAttribute("fill", "none");
  // The marks stay while a piece is held and moved.
  await hand.down(await centre(page, "g1"));
  await hand.move(await centre(page, "g4"));
  expect(await marked(page)).toEqual(["e2 move", "f3 move", "h3 move"]);
  await hand.up();
  expect(await marked(page)).toEqual([]);
});

test("AC-2.3: a press that slides off its square calls the move off", async ({
  page,
}) => {
  await tap(hand, page, "e2");
  await hand.down(await centre(page, "e3"));
  await hand.move(await centre(page, "a5"));
  await hand.up();
  await expectShown(page, START);
  expect(await chosen(page)).toEqual(["e2"]);
  await tap(hand, page, "e3");
  await expectShown(page, after(["e2", "e3"]));
});

test("AC-2.3: a square that is not legal leaves the board as it was", async ({
  page,
}) => {
  await drag(hand, page, "e2", "e5");
  await expectShown(page, START);
  await tap(hand, page, "e2");
  await tap(hand, page, "e5");
  expect(await chosen(page)).toEqual([]);
  await expectShown(page, START);
  await drag(hand, page, "e2", "e4"); // it is still white's turn
  await expectShown(page, after(["e2", "e4"]));
});

const OPEN = "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5";
const opened: [Square, Square][] = [
  ["e2", "e4"],
  ["e7", "e5"],
  ["g1", "f3"],
  ["b8", "c6"],
  ["f1", "c4"],
  ["f8", "c5"],
];

test("AC-2.4: castling by two taps and by dragging takes the rook along", async ({
  page,
}) => {
  await playAll(page, OPEN);
  await playAll(page, "e1g1");
  await expectShown(page, after(...opened, ["e1", "g1"], ["h1", "f1"]));
  await playAll(page, "g8f6 d2d3");
  await drag(hand, page, "e8", "g8");
  await expectShown(
    page,
    after(
      ...opened,
      ["e1", "g1"],
      ["h1", "f1"],
      ["g8", "f6"],
      ["d2", "d3"],
      ["e8", "g8"],
      ["h8", "f8"],
    ),
  );
});

test("AC-2.5: en passant takes the pawn that passed", async ({ page }) => {
  await playAll(page, "e2e4 a7a6 e4e5 d7d5");
  await tap(hand, page, "e5");
  expect(await marked(page)).toEqual(["d6 capture", "e6 move"]);
  await tap(hand, page, "d6");
  const expected = after(
    ["e2", "e4"],
    ["a7", "a6"],
    ["e4", "e5"],
    ["d7", "d5"],
    ["e5", "d6"],
  );
  delete expected.d5;
  await expectShown(page, expected);
});
