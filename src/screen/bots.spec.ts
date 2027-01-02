// Playing against a bot. The seed in the address repeats the same game.
import { expect, type Page, test } from "@playwright/test";
import { settings } from "../settings.ts";
import {
  against,
  bothSides,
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
const options = (page: Page) => page.locator(".panel li");

async function move(page: Page, from: "e2" | "d2" | "a2", to: "e4" | "d4" | "a3") {
  await tap(hand, page, from);
  await tap(hand, page, to);
}

test("AC-3.3: the page starts against Random, which answers", async ({ page }, info) => {
  await move(page, "e2", "e4");
  await expect(status(page)).toHaveText("White to move");
  const position = await shown(page);
  const moved = Object.entries(position).filter(
    ([square, piece]) => piece.startsWith("b") && START[square] !== piece,
  );
  expect(moved).toHaveLength(1);
  await expect(options(page)).toHaveCount(settings.options);
  await expect(options(page).first()).toHaveAttribute("aria-current", "true");
  await expect(options(page).first()).toContainText("5%");
  await expect(page.locator(".panel h2")).toHaveText("Random: chance of each move");
  await page.screenshot({
    path: `artifacts/screenshots/${info.project.name}-random.png`,
    animations: "disabled",
  });
});

test("AC-3.8: the same seed gives the same reply", async ({ page }) => {
  const reply = async () => {
    await move(page, "e2", "e4");
    await expect(status(page)).toHaveText("White to move");
    return options(page).allTextContents();
  };
  const first = await reply();
  await page.reload();
  expect(await reply()).toEqual(first);
});

test("AC-3.10: you cannot move for the bot", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await against(page, "Greedy");
  await move(page, "e2", "e4");
  await expect(status(page)).toHaveText("Greedy is thinking…");
  await tap(hand, page, "e7");
  await expect(page.locator("[data-mark]")).toHaveCount(0);
  await tap(hand, page, "d2");
  await expect(page.locator("[data-mark]")).toHaveCount(0);
  await page.clock.runFor(1000);
  await expect(status(page)).toHaveText("White to move");
  await expect(options(page)).toHaveCount(settings.options);
});

test("AC-3.10: another opponent calls off the bot's move", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await move(page, "e2", "e4");
  await expect(status(page)).toContainText("thinking");
  await against(page, "Greedy");
  await page.clock.runFor(2000);
  await expect(status(page)).toHaveText("White to move");
  await expectShown(page, START);
  await expect(options(page)).toHaveCount(0);
});

test("AC-3.10: Restart during a game calls off the bot's move", async ({ page }) => {
  const again = button(page, "Restart");
  const undo = button(page, "Undo");
  await page.clock.install();
  await page.reload();
  await expect(undo).toBeDisabled();
  await against(page, "Greedy");
  await move(page, "e2", "e4");
  await expect(status(page)).toHaveText("Greedy is thinking…");
  await again.click();
  await page.clock.runFor(2000);
  await expect(status(page)).toHaveText("White to move");
  await expectShown(page, START);
  await expect(options(page)).toHaveCount(0);
  await expect(undo).toBeDisabled();
  // Also between moves, and the same bot answers in the new game.
  await move(page, "d2", "d4");
  await page.clock.runFor(1000);
  await expect(options(page)).toHaveCount(settings.options);
  await expect(page.locator(".panel h2")).toContainText("Greedy");
  await again.click();
  await expectShown(page, START);
});

test("AC-4.2: Back keeps the game", async ({ page }) => {
  await move(page, "e2", "e4");
  await expect(status(page)).toHaveText("White to move");
  const position = await shown(page);
  await button(page, "New game").click();
  await expect(options(page).first()).toBeHidden();
  await button(page, "Back").click();
  await expectShown(page, position);
  await expect(options(page)).toHaveCount(settings.options);
  await bothSides(page);
  await expectShown(page, START);
  await expect(options(page)).toHaveCount(0);
});

test("AC-3.12: everything fits without scrolling", async ({ page }) => {
  await move(page, "e2", "e4");
  await expect(options(page)).toHaveCount(settings.options);
  const view = page.viewportSize();
  if (!view) throw new Error("there is no screen");
  for (const part of [".board", ".status", ".moves", ".panel", ".controls"]) {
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
});

test("AC-3.7: 5 options with bars, and the best 3 numbered on the board", async ({
  page,
}, info) => {
  await against(page, "Greedy");
  await move(page, "e2", "e4");
  await expect(options(page)).toHaveCount(5);
  await expect(page.locator(".panel .bar")).toHaveCount(5);
  await expect(page.locator(".panel .number")).toHaveText(["1", "2", "3", "", ""]);
  // A number on each square that one of the best 3 goes to.
  const badges = await page.locator("[data-badge]").allTextContents();
  expect(badges.join(" ").split(" ").sort()).toEqual(["1", "2", "3"]);
  const view = page.viewportSize();
  if (!view) throw new Error("there is no screen");
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  ).toEqual([view.width, view.height]);
  for (const part of [options(page).last(), page.locator(".controls")]) {
    const box = await part.boundingBox();
    if (!box) throw new Error("a part is not shown");
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  }
  await page.screenshot({
    path: `artifacts/screenshots/${info.project.name}-options.png`,
    animations: "disabled",
  });
});
