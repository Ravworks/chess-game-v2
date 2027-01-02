// The setup, the move list, "Undo" and "Restart".
import { expect, type Page, test } from "@playwright/test";
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import {
  after,
  against,
  bothSides,
  centre,
  drag,
  expectShown,
  type Hand,
  handFor,
  START,
  shown,
  tap,
} from "./testing.ts";

let hand: Hand;

test.beforeEach(async ({ page, hasTouch }) => {
  await page.goto("/?seed=1");
  ({ hand } = await handFor(page, hasTouch));
});

const status = (page: Page) => page.getByRole("status");
const button = (page: Page, name: string) => page.getByRole("button", { name });
const turns = (page: Page) => page.locator(".moves li");
const options = (page: Page) => page.locator(".panel li");

async function playAll(page: Page, moves: string) {
  for (const move of moves.split(" ")) {
    await tap(hand, page, move.slice(0, 2) as Square);
    await tap(hand, page, move.slice(2, 4) as Square);
  }
}

/** The page does not scroll, and these parts are on the screen. */
async function expectFits(page: Page, parts: string[]) {
  const view = page.viewportSize();
  if (!view) throw new Error("there is no screen");
  for (const part of parts) {
    const box = await page.locator(part).boundingBox();
    if (!box) throw new Error(`${part} is not shown`);
    expect(box.x, part).toBeGreaterThanOrEqual(0);
    expect(box.y, part).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, part).toBeLessThanOrEqual(view.width);
    expect(box.y + box.height, part).toBeLessThanOrEqual(view.height);
  }
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  ).toEqual([view.width, view.height]);
}

const save = (page: Page, project: string, name: string) =>
  page.screenshot({
    path: `artifacts/screenshots/${project}-${name}.png`,
    animations: "disabled",
  });

test("AC-4.2: the setup fits, offers the current game and does not move the board", async ({
  page,
}, info) => {
  const before = await page.locator(".board").boundingBox();
  expect(before?.width).toBeGreaterThanOrEqual(320);
  await button(page, "New game").click();
  await expect(page.getByRole("radio", { name: "Play against a bot" })).toBeChecked();
  for (const [group, name] of [
    ["Bot", "Random"],
    ["Colour", "White"],
  ] as const) {
    await expect(
      page.getByRole("group", { name: group }).getByRole("button", { name }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await expectFits(page, [".board", ".status", ".setup", ".actions"]);
  expect(await page.locator(".board").boundingBox()).toEqual(before);
  // Nothing in the setup lies over the board.
  for (const part of await page.locator(".setup button, .setup label").all()) {
    const box = await part.boundingBox();
    if (!box || !before) continue;
    const beside = box.x >= before.x + before.width;
    expect(beside || box.y >= before.y + before.height).toBe(true);
  }
  await save(page, info.project.name, "setup");
});

test("AC-4.2: a bot waits while the setup is open", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await playAll(page, "e2e4");
  await expect(status(page)).toContainText("thinking");
  await button(page, "New game").click();
  await page.clock.runFor(2000);
  await expectShown(page, after(["e2", "e4"]));
  await tap(hand, page, "d2");
  await expect(page.locator("[data-mark]")).toHaveCount(0);
  await button(page, "Back").click();
  await page.clock.runFor(1000);
  await expect(options(page)).toHaveCount(settings.options);
});

test("AC-4.3: as black you sit at the bottom, and the bot moves first", async ({
  page,
}, info) => {
  await against(page, "Greedy", "Black");
  await expect(status(page)).toHaveText("Black to move");
  await expect(turns(page)).toHaveCount(1);
  // The names of the squares are turned too: h is on the left, and 1 at the top.
  const board = await page.locator(".board").boundingBox();
  const h = await page.locator(".coordinates text", { hasText: "h" }).boundingBox();
  const one = await page.locator(".coordinates text", { hasText: "1" }).boundingBox();
  expect(h?.x).toBeLessThan((board?.x ?? 0) + (board?.width ?? 0) / 8);
  expect(one?.y).toBeLessThan((board?.y ?? 0) + (board?.height ?? 0) / 8);
  const e7 = await centre(page, "e7", "b");
  expect(e7.y).toBeGreaterThan((board?.y ?? 0) + (board?.height ?? 0) / 2);
  await hand.tap(e7);
  await expect(page.locator("[data-mark]")).toHaveCount(2);
  await save(page, info.project.name, "black");
  await hand.down(e7);
  await hand.move(await centre(page, "e5", "b"));
  await hand.up();
  await expect(turns(page).first()).toContainText("e5");
  await expect.poll(async () => (await shown(page, "b")).e5).toBe("bp");
});

test("AC-4.3: a random colour is one of the two", async ({ page }) => {
  await against(page, "Random", "Random");
  await expect(status(page)).toHaveText(/(White|Black) to move/);
  await button(page, "New game").click();
  await expect(
    page.getByRole("group", { name: "Colour" }).getByRole("button", { name: "Random" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("AC-4.5: the moves are written down, by turn", async ({ page }) => {
  await bothSides(page);
  await playAll(page, "e2e4 e7e5 g1f3");
  await expect(turns(page)).toHaveText(["1.e4e5", "2.Nf3"]);
});

test("AC-4.5, AC-4.9: the newest move of a long game stays in view", async ({
  page,
}, info) => {
  await bothSides(page);
  const shuffle = "g1f3 g8f6 f3g1 f6g8";
  await playAll(page, `e2e4 e7e5 d2d4 d7d5 ${shuffle} b1c3 b8c6 ${shuffle} a2a3`);
  await expect(turns(page)).toHaveCount(8);
  await expect(turns(page).last()).toBeInViewport({ ratio: 1 });
  await expectFits(page, [".board", ".moves", ".panel", ".controls"]);
  await save(page, info.project.name, "moves");
});

test("AC-4.6: Undo takes back your move and the bot's answer", async ({ page }) => {
  await expect(button(page, "Undo")).toBeDisabled();
  await playAll(page, "e2e4");
  await expect(status(page)).toHaveText("White to move");
  const position = await shown(page);
  const list = await options(page).allTextContents();
  const written = await turns(page).allTextContents();
  await drag(hand, page, "d2", "d4");
  await expect(turns(page)).toHaveCount(2);
  await expect(status(page)).toHaveText("White to move");
  await button(page, "Undo").click();
  await expectShown(page, position);
  await expect(turns(page)).toHaveText(written);
  expect(await options(page).allTextContents()).toEqual(list);
  await button(page, "Undo").click();
  await expectShown(page, START);
  await expect(turns(page)).toHaveCount(0);
  await expect(options(page)).toHaveCount(0);
  await expect(button(page, "Undo")).toBeDisabled();
});

async function watch(page: Page, white: string, black: string) {
  await button(page, "New game").click();
  await page.getByRole("radio", { name: "Watch two bots" }).check();
  for (const [group, name] of [
    ["White bot", white],
    ["Black bot", black],
  ] as const) {
    await page.getByRole("group", { name: group }).getByRole("button", { name }).click();
  }
  await button(page, "Start").click();
}

test("AC-4.7: two bots play, pause, play on and can be undone", async ({
  page,
}, info) => {
  await page.clock.install();
  await page.reload();
  await expect(button(page, "Pause")).toBeHidden();
  await watch(page, "Greedy", "Random");
  await page.clock.runFor(2500);
  await expect(turns(page)).toHaveCount(1);
  await expect(page.locator(".panel h2")).toContainText("(Black)");
  await expect(options(page)).toHaveCount(settings.options);
  await tap(hand, page, "d2");
  await expect(page.locator("[data-mark]")).toHaveCount(0);
  await expectFits(page, [".board", ".moves", ".panel", ".controls", ".watch"]);
  await save(page, info.project.name, "watch");

  await button(page, "Pause").click();
  await expect(status(page)).toHaveText("Paused. White to move");
  const written = await turns(page).allTextContents();
  await page.clock.runFor(10_000);
  expect(await turns(page).allTextContents()).toEqual(written);
  // Back from the setup leaves it paused.
  await button(page, "New game").click();
  await expectFits(page, [".board", ".setup", ".actions"]);
  await button(page, "Back").click();
  await page.clock.runFor(5000);
  expect(await turns(page).allTextContents()).toEqual(written);

  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.clock.runFor(1500);
  await expect(turns(page)).toHaveCount(2);
  await button(page, "Undo").click();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await page.clock.runFor(5000);
  await expect(page.locator(".moves")).not.toContainText("3.");
});

test("AC-4.7: the speed sets how soon each move follows", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await watch(page, "Random", "Random");
  await expect(button(page, "Normal")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Fast").click();
  // The move under way still takes the old time.
  await page.clock.runFor(1100);
  const count = async () =>
    (await turns(page).locator("span:not(:first-child)").allTextContents()).filter(
      Boolean,
    ).length;
  const before = await count();
  await page.clock.runFor(2000);
  expect((await count()) - before).toBeGreaterThanOrEqual(4);
  await button(page, "Slow").click();
  await page.clock.runFor(500);
  const slowed = await count();
  await page.clock.runFor(4000);
  expect((await count()) - slowed).toBeLessThanOrEqual(2);
});

test("AC-4.7: Restart and a new game stop the old one", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await watch(page, "Random", "Greedy");
  await page.clock.runFor(3500);
  await button(page, "Restart").click();
  await expect(turns(page)).toHaveCount(0);
  await bothSides(page);
  await page.clock.runFor(5000);
  await expectShown(page, START);
  await expect(turns(page)).toHaveCount(0);
  await expect(button(page, "Pause")).toBeHidden();
});

test("AC-4.7: the options are numbered on the board while two bots play", async ({
  page,
}) => {
  await page.clock.install();
  await page.reload();
  await watch(page, "Greedy", "Random");
  await page.clock.runFor(1500);
  await expect(turns(page)).toHaveCount(1);
  // The next bot is already at work.
  await expect(status(page)).toContainText("thinking");
  await expect(page.locator("[data-badge]").first()).toBeVisible();
});

test("AC-4.9: everything fits while Planner is watched", async ({ page }) => {
  await watch(page, "Planner", "Planner");
  await expect(page.locator(".panel h2")).toContainText("Planner (White)");
  await button(page, "Pause").click();
  const heading = await page.locator(".panel h2").boundingBox();
  expect(heading?.height).toBeLessThan(25);
  expect(
    await page.locator(".panel h2").evaluate((h) => h.scrollWidth - h.clientWidth),
  ).toBeLessThanOrEqual(0);
  await expectFits(page, [".board", ".moves", ".panel", ".controls", ".watch"]);
});

test("AC-4.5: the newest move stays in view when the list changes size", async ({
  page,
}) => {
  const wide = { width: 1280, height: 720 };
  await page.setViewportSize(wide);
  await page.clock.install();
  await page.reload();
  await watch(page, "Random", "Random");
  await button(page, "Fast").click();
  await page.clock.runFor(30_000);
  await button(page, "Pause").click();
  expect(await turns(page).count()).toBeGreaterThan(25);
  const newest = () => expect(turns(page).last()).toBeInViewport({ ratio: 0.95 });
  await newest();
  // Turned upright, and back.
  await page.setViewportSize({ width: 360, height: 640 });
  await newest();
  await page.setViewportSize(wide);
  await newest();
  // Lying down, the setup leaves the list less room.
  await button(page, "New game").click();
  await page.getByRole("radio", { name: "Watch two bots" }).check();
  await newest();
});

test("AC-4.3: as black a pawn can become another piece", async ({ page }) => {
  await against(page, "Random", "Black");
  const at = (square: Square) => centre(page, square, "b");
  // With this seed, these moves take a pawn to the last row.
  for (const move of "b7b5 b5b4 b4c3 c3c2 c2d1".split(" ")) {
    await expect(status(page)).toContainText("Black to move");
    await hand.tap(await at(move.slice(0, 2) as Square));
    await hand.tap(await at(move.slice(2) as Square));
  }
  await expect(page.locator("[data-choose]")).toHaveCount(4);
  // The choices go from the last row inwards: d1, d2, d3, d4.
  await hand.tap(await at("d4"));
  await expect.poll(async () => (await shown(page, "b")).d1).toBe("bn");
});
