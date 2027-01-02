// Promotion, check and the end of the game, all reached by playing from the start.
import { expect, type Page, test } from "@playwright/test";
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import {
  after,
  bothSides,
  drag,
  expectShown,
  type Hand,
  handFor,
  marked,
  outside,
  START,
  shown,
  tap,
} from "./testing.ts";

let hand: Hand;

test.beforeEach(async ({ page, hasTouch }) => {
  await page.goto("/");
  await bothSides(page);
  ({ hand } = await handFor(page, hasTouch));
});

async function playAll(page: Page, moves: string) {
  for (const move of moves.split(" ")) {
    await tap(hand, page, move.slice(0, 2) as Square);
    await tap(hand, page, move.slice(2, 4) as Square);
  }
}

const status = (page: Page) => page.getByRole("status");
const again = (page: Page) => page.getByRole("button", { name: "Restart" });
const undo = (page: Page) => page.getByRole("button", { name: "Undo" });
const chooser = (page: Page) => page.locator("[data-choose]");
const save = (page: Page, project: string, name: string) =>
  page.screenshot({
    path: `artifacts/screenshots/${project}-${name}.png`,
    animations: "disabled", // not halfway through a slide
  });

/** The board and the words fit on the screen, with nothing to scroll to. */
async function expectFits(page: Page) {
  const view = page.viewportSize();
  if (!view) throw new Error("there is no screen");
  for (const part of [page.locator(".board"), status(page), page.locator(".controls")]) {
    const box = await part.boundingBox();
    if (!box) throw new Error("a part is not shown");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  }
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  ).toEqual([view.width, view.height]);
}

test("AC-2.1: the screen says whose turn it is", async ({ page }) => {
  await expect(status(page)).toHaveText("White to move");
  await playAll(page, "e2e4");
  await expect(status(page)).toHaveText("Black to move");
  await expect(again(page)).toBeVisible();
  await expectFits(page);
});

test("AC-2.2: the marks can be seen", async ({ page }, info) => {
  await playAll(page, "e2e4 d7d5");
  await tap(hand, page, "e4");
  await expect(page.locator("[data-mark]")).toHaveCount(2);
  await save(page, info.project.name, "marks");
});

/** The colour of a square when it belongs to the last move. */
const lastColour = (square: Square) =>
  /* a1 is dark */ ("abcdefgh".indexOf(square.charAt(0)) + Number(square.charAt(1))) %
    2 ===
  0
    ? settings.colors.lastLightSquare
    : settings.colors.lastDarkSquare;

/** Exactly these two squares are coloured as the last move. */
async function expectLast(page: Page, squares: Square[]) {
  await expect
    .poll(() =>
      page
        .locator("rect[data-last]")
        .evaluateAll((all) => all.map((one) => one.getAttribute("data-square")).sort()),
    )
    .toEqual([...squares].sort());
}

const square = (page: Page, name: Square) => page.locator(`rect[data-square="${name}"]`);

test("AC-2.16: both squares of the last move are coloured", async ({ page }, info) => {
  await expectLast(page, []);
  await playAll(page, "e2e4");
  await expectLast(page, ["e2", "e4"]);
  for (const name of ["e2", "e4"] as const) {
    await expect(square(page, name)).toHaveAttribute("fill", lastColour(name));
  }
  await drag(hand, page, "e7", "e5");
  await expectLast(page, ["e7", "e5"]);
  await expect(square(page, "e2")).toHaveAttribute("fill", settings.colors.lightSquare);
  // A move that is not legal leaves it as it was.
  await drag(hand, page, "e4", "e5");
  await expectLast(page, ["e7", "e5"]);
  // The colour stays under a dot and under a ring.
  await playAll(page, "g1f3 b8c6 f1b5 c6d4");
  await tap(hand, page, "b5"); // c6, where the knight came from, is a move
  await expect(page.locator('[data-on="c6"]')).toHaveAttribute("data-mark", "move");
  await expect(square(page, "c6")).toHaveAttribute("fill", lastColour("c6"));
  await tap(hand, page, "f3"); // d4, where it went, can be taken
  await expect(page.locator('[data-on="d4"]')).toHaveAttribute("data-mark", "capture");
  await expect(square(page, "d4")).toHaveAttribute("fill", lastColour("d4"));
  await expect(square(page, "f3")).toHaveAttribute("fill", settings.colors.chosenSquare);
  await save(page, info.project.name, "last-move");
});

test("AC-2.16: the last move is coloured beside a check, until a new game", async ({
  page,
}, info) => {
  await playAll(page, "f2f3 e7e5 g2g4 d8h4");
  await expectLast(page, ["d8", "h4"]);
  await expect(square(page, "e1")).toHaveAttribute("fill", settings.colors.checkSquare);
  await expect(square(page, "h4")).toHaveAttribute("fill", lastColour("h4"));
  await save(page, info.project.name, "last-move-check");
  await again(page).click();
  await expectLast(page, []);
});

test("AC-2.7: a king in check is marked, and the screen says so", async ({
  page,
}, info) => {
  await playAll(page, "e2e4 f7f6 d1h5");
  await expect(status(page)).toHaveText("Check. Black to move");
  await expect(page.locator("rect[data-check]")).toHaveAttribute("data-square", "e8");
  await expect(page.locator('rect[data-square="e8"]')).toHaveAttribute(
    "fill",
    settings.colors.checkSquare,
  );
  await save(page, info.project.name, "check");
  await playAll(page, "g7g6");
  await expect(page.locator("rect[data-check]")).toHaveCount(0);
  await expect(status(page)).toHaveText("White to move");
});

test("AC-2.8, AC-2.10: after checkmate no piece moves, until a new game", async ({
  page,
}, info) => {
  await playAll(page, "f2f3 e7e5 g2g4 d8h4");
  await expect(status(page)).toHaveText("Checkmate. Black wins");
  const end = await shown(page);
  for (const [from, to] of [
    ["a2", "a3"],
    ["a7", "a6"],
  ] as const) {
    await drag(hand, page, from, to);
    await tap(hand, page, from);
    expect(await marked(page)).toEqual([]);
  }
  expect(await shown(page)).toEqual(end);
  await expectFits(page);
  await save(page, info.project.name, "checkmate");
  await again(page).click();
  await expectShown(page, START);
  await expect(status(page)).toHaveText("White to move");
  await expect(page.locator("rect[data-check]")).toHaveCount(0);
  await expect(undo(page)).toBeDisabled();
  await playAll(page, "e2e4");
  await expectShown(page, after(["e2", "e4"]));
});

test("AC-2.9: stalemate ends the game as a draw", async ({ page }) => {
  await playAll(
    page,
    "e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 " +
      "d3h7 b8c8 f7g6 c8e6",
  );
  await expect(status(page)).toHaveText("Draw by stalemate");
  await expect(again(page)).toBeVisible();
});

test("AC-2.9: the same position three times ends the game as a draw", async ({
  page,
}) => {
  await playAll(page, "g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1");
  await expect(status(page)).toHaveText("Black to move");
  await playAll(page, "f6g8");
  await expect(status(page)).toHaveText("Draw: same position three times");
  await expectFits(page);
});

/** White's pawn is on h7 and can take the knight on g8, or nothing else. */
const NEARLY = "h2h4 g7g5 h4g5 a7a6 g5g6 a6a5 g6h7 a5a4";
const nearly: [Square, Square][] = [
  ["h2", "h4"],
  ["g7", "g5"],
  ["h4", "g5"],
  ["a7", "a6"],
  ["g5", "g6"],
  ["a6", "a5"],
  ["g6", "h7"],
  ["a5", "a4"],
];

test("AC-2.6: the player chooses what a pawn becomes", async ({ page }, info) => {
  for (const [type, name] of [
    ["q", "queen"],
    ["r", "rook"],
    ["b", "bishop"],
    ["n", "knight"],
  ] as const) {
    await playAll(page, NEARLY);
    await playAll(page, "h7g8");
    await expect(chooser(page)).toHaveCount(4);
    if (type === "q") {
      await expectShown(page, after(...nearly)); // nothing has moved yet
      await save(page, info.project.name, "promotion");
    }
    // The choices go from the last row inwards: g8, g7, g6, g5.
    await tap(hand, page, `g${8 - "qrbn".indexOf(type)}` as Square);
    await expect(chooser(page)).toHaveCount(0);
    const expected = after(...nearly, ["h7", "g8"]);
    expected.g8 = `w${type}`;
    await expectShown(page, expected);
    await expect(status(page), name).toContainText("Black to move");
    await page.reload();
    await bothSides(page);
  }
});

test("AC-2.6: choosing outside the chooser calls the move off", async ({ page }) => {
  await playAll(page, NEARLY);
  await drag(hand, page, "h7", "g8");
  await expect(chooser(page)).toHaveCount(4);
  await tap(hand, page, "d4"); // elsewhere on the board
  await expect(chooser(page)).toHaveCount(0);
  await expectShown(page, after(...nearly));
  await drag(hand, page, "h7", "g8");
  await hand.tap(await outside(page)); // next to the board
  await expect(chooser(page)).toHaveCount(0);
  await expectShown(page, after(...nearly));
  await expect(status(page)).toHaveText("White to move");
  await drag(hand, page, "h7", "g8");
  await tap(hand, page, "g8");
  const expected = after(...nearly, ["h7", "g8"]);
  expected.g8 = "wq";
  await expectShown(page, expected);
});
