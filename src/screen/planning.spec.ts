// The highlighted squares and the arrows.
import { expect, type Page, test } from "@playwright/test";
import type { Square } from "../rules/index.ts";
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
const reached = (page: Page, side: "yours" | "theirs") =>
  page
    .locator(`[data-reach="${side}"]`)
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
  await expect(page.locator("[data-reach]")).toHaveCount(0);
  await squares(page).click();
  await expect(squares(page)).toHaveAttribute("aria-pressed", "true");
  await bothSides(page);
  await expect(page.locator('[data-reach="yours"]')).not.toHaveCount(0);
  await playAll(page, "e2e4");
  await expect(page.locator('[data-reach="theirs"]')).not.toHaveCount(0);
  // Through the other two styles, and off again.
  for (let i = 0; i < 3; i++) await squares(page).click();
  await expect(squares(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-reach]")).toHaveCount(0);
});

test("AC-5.2, AC-5.4: both sides' squares follow the moves and undo", async ({
  page,
}, info) => {
  await bothSides(page);
  await squares(page).click();
  const start = await reached(page, "yours");
  expect(start).toContain("e4");
  expect(start).not.toContain("e5");
  await playAll(page, "e2e4");
  for (const side of ["yours", "theirs"] as const) {
    await expect.poll(() => reached(page, side)).toContain("d5");
    expect(await reached(page, side)).toContain("e5");
  }
  await button(page, "Undo").click();
  await expect.poll(() => reached(page, "yours")).toEqual(start);
  await playAll(page, "e2e4 d7d5");
  await tap(hand, page, "e4");
  for (const name of ["tint", "corners", "frames"]) {
    await expect(squares(page)).toContainText(name);
    await expect(page.locator('[data-mark="capture"]')).toHaveCount(1);
    await save(page, info.project.name, `squares-${name}`);
    await squares(page).click();
    await tap(hand, page, "e4");
    await tap(hand, page, "e4");
  }
});

test("AC-5.2: as black, your squares are black's", async ({ page }) => {
  await button(page, "New game").click();
  await page
    .getByRole("group", { name: "Colour" })
    .getByRole("button", { name: "Black" })
    .click();
  await button(page, "Start").click();
  await squares(page).click();
  await expect.poll(() => reached(page, "yours")).toContain("e6");
  expect(await reached(page, "yours")).toContain("f6");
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
