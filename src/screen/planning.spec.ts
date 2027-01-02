// The highlighted squares and the arrows.
import { expect, type Page, test } from "@playwright/test";
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import {
  after,
  bothSides,
  centre,
  drag,
  expectShown,
  type Hand,
  handFor,
  marked,
  outside,
  START,
  tap,
} from "./testing.ts";

let hand: Hand;

test.beforeEach(async ({ page, hasTouch }) => {
  await page.goto("/?seed=1");
  ({ hand } = await handFor(page, hasTouch));
});

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const squares = (page: Page) => button(page, /^Squares/);

/** The highlighted squares of one side, in order. */
const highlighted = (page: Page, side: "yours" | "theirs") =>
  page
    .locator(`[data-guarded="${side}"]`)
    .evaluateAll((all) => all.map((one) => one.getAttribute("data-on") as string).sort());

async function playAll(page: Page, moves: string) {
  for (const move of moves.split(" ")) {
    await tap(hand, page, move.slice(0, 2) as Square);
    await tap(hand, page, move.slice(2, 4) as Square);
  }
}

const save = (page: Page, project: string, name: string) =>
  page.screenshot({
    path: `artifacts/screenshots/${project}-${name}.png`,
    animations: "disabled",
  });

test("AC-5.1: Squares starts off, and stays on through moves and new games", async ({
  page,
}) => {
  await expect(page.locator("[data-guarded]")).toHaveCount(0);
  await squares(page).click();
  await expect(squares(page)).toHaveAttribute("aria-pressed", "true");
  await bothSides(page);
  await expect(page.locator('[data-guarded="yours"]')).not.toHaveCount(0);
  await playAll(page, "e2e4");
  await expect(page.locator('[data-guarded="theirs"]')).not.toHaveCount(0);
  await squares(page).click();
  await expect(squares(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-guarded]")).toHaveCount(0);
});

test("AC-5.2, AC-5.4: both sides' squares follow the moves and undo", async ({
  page,
}, info) => {
  await bothSides(page);
  await squares(page).click();
  const start = await highlighted(page, "yours");
  expect(start).toContain("e3");
  expect(start).not.toContain("e4");
  await playAll(page, "e2e4 e7e6");
  for (const side of ["yours", "theirs"] as const) {
    await expect.poll(() => highlighted(page, side)).toContain("d5");
    expect(await highlighted(page, side)).not.toContain("e5");
  }
  await button(page, "Undo").click();
  await button(page, "Undo").click();
  await expect.poll(() => highlighted(page, "yours")).toEqual(start);
  await playAll(page, "e2e4 d7d5");
  await tap(hand, page, "e4");
  await expect(page.locator('[data-mark="capture"]')).toHaveCount(1);
  await save(page, info.project.name, "squares");
});

test("AC-5.2: as black, your squares are black's", async ({ page }) => {
  await button(page, "New game").click();
  await page
    .getByRole("group", { name: "Colour" })
    .getByRole("button", { name: "Black" })
    .click();
  await button(page, "Start").click();
  await squares(page).click();
  // The bot has moved, and black's own back rows are guarded, not white's.
  await expect.poll(() => highlighted(page, "yours")).toContain("e7");
  expect(await highlighted(page, "yours")).not.toContain("e2");
});

const arrows = (page: Page) =>
  page
    .locator("[data-arrow]")
    .evaluateAll((all) =>
      all.map((one) => one.getAttribute("data-arrow") as string).sort(),
    );

test("AC-5.5: with Arrows on, a drag draws and no piece moves", async ({
  page,
}, info) => {
  await button(page, "Arrows").click();
  await drag(hand, page, "e2", "e4");
  await drag(hand, page, "g1", "f3");
  expect(await arrows(page)).toEqual(["e2e4", "g1f3"]);
  await tap(hand, page, "d2");
  await tap(hand, page, "d4");
  await expectShown(page, START);
  expect(await marked(page)).toEqual([]);
  await save(page, info.project.name, "arrows");
  // Off again: the piece moves, and the move clears the arrows.
  await button(page, "Arrows").click();
  await drag(hand, page, "d2", "d4");
  await expectShown(page, after(["d2", "d4"]));
  expect(await arrows(page)).toEqual([]);
});

test("AC-5.5: the right button draws without the button", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "a finger has no right button");
  const from = await centre(page, "e2");
  const to = await centre(page, "e4");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up({ button: "right" });
  expect(await arrows(page)).toEqual(["e2e4"]);
  await expectShown(page, START);
});

test("AC-5.6: drawing again removes, and a drag off the board draws nothing", async ({
  page,
}) => {
  await button(page, "Arrows").click();
  await drag(hand, page, "b1", "c3");
  await drag(hand, page, "b1", "c3");
  expect(await arrows(page)).toEqual([]);
  await drag(hand, page, "b1", "b1");
  await hand.down(await centre(page, "b1"));
  await hand.move(await outside(page));
  await hand.up();
  await hand.down(await centre(page, "b1"));
  await hand.move(await centre(page, "c3"));
  await hand.cancel();
  expect(await arrows(page)).toEqual([]);
  await expect(page.locator("[data-preview]")).toHaveCount(0);
});

test("AC-5.6: a bot's move, Undo and a new game clear the arrows", async ({ page }) => {
  const draw = async () => {
    await button(page, "Arrows").click();
    await drag(hand, page, "b1", "c3");
    await button(page, "Arrows").click();
  };
  // Two paused bots, so that the next move comes only when asked for.
  await button(page, "New game").click();
  await page.getByRole("radio", { name: "Watch two bots" }).check();
  await button(page, "Start").click();
  await button(page, "Pause").click();
  await draw();
  expect(await arrows(page)).toEqual(["b1c3"]);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => arrows(page)).toEqual([]);
  await button(page, "Pause").click();
  await draw();
  await button(page, "Undo").click();
  expect(await arrows(page)).toEqual([]);
  await draw();
  await button(page, "Restart").click();
  expect(await arrows(page)).toEqual([]);
});

/** Where the arrows of the guards start, by the colour of the side. */
const guardArrows = (page: Page) =>
  page
    .locator("[data-guard]")
    .evaluateAll((all) =>
      all
        .map((one) => `${one.getAttribute("data-guard")} ${one.getAttribute("fill")}`)
        .sort(),
    );

const { yours, theirs } = settings.highlights;

test("AC-5.14: a tap in Arrows mode shows who guards a square", async ({
  page,
}, info) => {
  await bothSides(page);
  await playAll(page, "e2e4 e7e6");
  await button(page, "Arrows").click();
  await drag(hand, page, "a2", "a4");
  await tap(hand, page, "d5");
  expect(await guardArrows(page)).toEqual([`e4d5 ${yours}`, `e6d5 ${theirs}`]);
  await save(page, info.project.name, "guards");
  // Another square replaces them, and the same one again removes them.
  await tap(hand, page, "f3");
  expect(await guardArrows(page)).toEqual(
    ["d1f3", "g1f3", "g2f3"].map((one) => `${one} ${yours}`),
  );
  await tap(hand, page, "f3");
  expect(await guardArrows(page)).toEqual([]);
  await expect(page.locator("[data-guarding]")).toHaveCount(0);
  // Drawing an arrow removes them too, and the drawn ones stay throughout.
  await tap(hand, page, "d5");
  await drag(hand, page, "h2", "h4");
  expect(await guardArrows(page)).toEqual([]);
  expect(await arrows(page)).toEqual(["a2a4", "h2h4"]);
  // A drag that comes back to where it began is no tap.
  await hand.down(await centre(page, "d5"));
  await hand.move(await centre(page, "d3"));
  await hand.move(await centre(page, "d5"));
  await hand.up();
  expect(await guardArrows(page)).toEqual([]);
  // A square nothing guards is still outlined.
  await tap(hand, page, "a8");
  await expect(page.locator('[data-guarding="a8"]')).toHaveCount(1);
});

test("AC-5.14: selecting a square or a move removes the guards", async ({ page }) => {
  await bothSides(page);
  const guardsOf = async (square: Square) => {
    await button(page, "Arrows").click();
    await tap(hand, page, square);
    await button(page, "Arrows").click();
  };
  await guardsOf("f3");
  // The same square, as to move its piece, keeps them. Another one does not.
  await tap(hand, page, "f3");
  expect(await guardArrows(page)).toHaveLength(3);
  await tap(hand, page, "g1");
  expect(await guardArrows(page)).toEqual([]);
  await guardsOf("f3");
  await drag(hand, page, "e2", "e4");
  expect(await guardArrows(page)).toEqual([]);
  await expect(page.locator("[data-guarding]")).toHaveCount(0);
});

test("AC-5.14: the right button shows them too, also in a replay", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "a finger has no right button");
  await bothSides(page);
  await playAll(page, "e2e4 e7e6");
  await button(page, "Restart").click();
  await button(page, "Replay").click();
  await button(page, "To the end").click();
  const d5 = await centre(page, "d5");
  await page.mouse.click(d5.x, d5.y, { button: "right" });
  expect(await guardArrows(page)).toEqual([`e4d5 ${yours}`, `e6d5 ${theirs}`]);
  await button(page, "One move back").click();
  expect(await guardArrows(page)).toEqual([]);
});
