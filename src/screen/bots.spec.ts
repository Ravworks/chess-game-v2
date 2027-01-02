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
