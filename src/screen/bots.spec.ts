// Playing against a bot. The seed in the address repeats the same game.
import { expect, type Page, test } from "@playwright/test";
import {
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
const opponent = (page: Page, name: string) => page.getByRole("button", { name });
const options = (page: Page) => page.locator(".panel li");

async function move(page: Page, from: "e2" | "d2" | "a2", to: "e4" | "d4" | "a3") {
  await tap(hand, page, from);
  await tap(hand, page, to);
}

test("AC-3.3: the page starts against Random, which answers", async ({ page }, info) => {
  await expect(opponent(page, "Random")).toHaveAttribute("aria-pressed", "true");
  await move(page, "e2", "e4");
  await expect(status(page)).toHaveText("White to move");
  const position = await shown(page);
  const moved = Object.entries(position).filter(
    ([square, piece]) => piece.startsWith("b") && START[square] !== piece,
  );
  expect(moved).toHaveLength(1);
  await expect(options(page)).toHaveCount(3);
  await expect(options(page).first()).toHaveAttribute("aria-current", "true");
  await expect(options(page).first()).toContainText("5%");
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
  await opponent(page, "Greedy").click();
  await move(page, "e2", "e4");
  await expect(status(page)).toHaveText("Greedy is thinking…");
  await tap(hand, page, "e7");
  await expect(page.locator("[data-mark]")).toHaveCount(0);
  await tap(hand, page, "d2");
  await expect(page.locator("[data-mark]")).toHaveCount(0);
  await page.clock.runFor(1000);
  await expect(status(page)).toHaveText("White to move");
  await expect(options(page)).toHaveCount(3);
});

test("AC-3.10: another opponent calls off the bot's move", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await move(page, "e2", "e4");
  await expect(status(page)).toContainText("thinking");
  await opponent(page, "Greedy").click();
  await page.clock.runFor(2000);
  await expect(status(page)).toHaveText("White to move");
  await expectShown(page, START);
  await expect(options(page)).toHaveCount(0);
});

test("AC-3.10: New game during a game calls off the bot's move", async ({ page }) => {
  const again = opponent(page, "New game");
  await page.clock.install();
  await page.reload();
  await expect(again).toBeHidden();
  await opponent(page, "Greedy").click();
  await move(page, "e2", "e4");
  await expect(status(page)).toHaveText("Greedy is thinking…");
  await again.click();
  await page.clock.runFor(2000);
  await expect(status(page)).toHaveText("White to move");
  await expectShown(page, START);
  await expect(options(page)).toHaveCount(0);
  await expect(opponent(page, "Greedy")).toHaveAttribute("aria-pressed", "true");
  await expect(again).toBeHidden();
  // Also between moves, and the bot answers in the new game.
  await move(page, "d2", "d4");
  await page.clock.runFor(1000);
  await expect(options(page)).toHaveCount(3);
  await again.click();
  await expectShown(page, START);
});

test("AC-3.3: choosing the same opponent keeps the game", async ({ page }) => {
  await move(page, "e2", "e4");
  await expect(status(page)).toHaveText("White to move");
  await opponent(page, "Random").click();
  await expect(options(page)).toHaveCount(3);
  await bothSides(page);
  await expectShown(page, START);
  await expect(options(page)).toHaveCount(0);
});

test("AC-3.12: everything fits without scrolling", async ({ page }) => {
  await move(page, "e2", "e4");
  await expect(options(page)).toHaveCount(3);
  const view = page.viewportSize();
  if (!view) throw new Error("there is no screen");
  for (const part of [".board", ".status", ".opponents", ".panel", ".controls"]) {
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

test("AC-3.12: each look of the options shows them and fits", async ({ page }, info) => {
  await opponent(page, "Greedy").click();
  await move(page, "e2", "e4");
  await expect(options(page)).toHaveCount(3);
  const look = page.getByLabel("Look of the options");
  const view = page.viewportSize();
  if (!view) throw new Error("there is no screen");
  for (const style of ["list", "bars", "board"]) {
    await look.selectOption(style);
    await expect(options(page)).toHaveCount(3);
    await expect(page.locator(".panel .bar")).toHaveCount(style === "bars" ? 3 : 0);
    const badges = page.locator("[data-badge]");
    if (style === "board") {
      // A number on each square that an option goes to.
      await expect(page.locator(".panel .number")).toHaveText(["1", "2", "3"]);
      expect((await badges.allTextContents()).join(" ").split(" ").sort()).toEqual([
        "1",
        "2",
        "3",
      ]);
    } else {
      await expect(badges).toHaveCount(0);
    }
    expect(
      await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ]),
    ).toEqual([view.width, view.height]);
    const box = await page.locator(".controls").boundingBox();
    if (!box) throw new Error("there are no controls");
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
    await page.screenshot({
      path: `artifacts/screenshots/${info.project.name}-look-${style}.png`,
      animations: "disabled",
    });
  }
});
