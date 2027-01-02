// How pieces move.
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
  tap,
} from "./testing.ts";

let hand: Hand;

test.beforeEach(async ({ page, hasTouch }) => {
  // Note how long each movement on the screen takes.
  await page.addInitScript(() => {
    const moved: { what: string; ms: number }[] = [];
    Object.assign(window, { moved });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const what = this.hasAttribute("data-taken") ? "fade" : "piece";
      const ms = typeof options === "number" ? options : Number(options?.duration);
      moved.push({ what, ms });
      return animate.call(this, frames, options);
    };
  });
  await page.goto("/?seed=1");
  ({ hand } = await handFor(page, hasTouch));
});

/** What moved since the last time this was asked, such as "piece 280". */
const moved = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { moved: { what: string; ms: number }[] }).moved
      .splice(0)
      .map(({ what, ms }) => `${what} ${ms}`)
      .sort(),
  );

async function playAll(page: Page, moves: string) {
  for (const move of moves.split(" ")) {
    await tap(hand, page, move.slice(0, 2) as Square);
    await tap(hand, page, move.slice(2, 4) as Square);
  }
}

const { ms } = settings.movement;

test("AC-6.7: a piece travels no longer than 0.3 seconds", () => {
  expect(ms).toBeLessThanOrEqual(300);
});

test("AC-6.7: a piece glides, and a taken piece fades meanwhile", async ({ page }) => {
  await bothSides(page);
  await playAll(page, "e2e4 d7d5");
  expect(await moved(page)).toEqual([`piece ${ms}`, `piece ${ms}`]);
  await playAll(page, "e4d5");
  expect(await moved(page)).toEqual([`fade ${ms}`, `piece ${ms}`]);
  await expect(page.locator("[data-taken]")).toHaveCount(0);
});

test("AC-6.7: en passant fades the pawn beside, and a dragged piece stays put", async ({
  page,
}) => {
  await bothSides(page);
  await playAll(page, "e2e4 a7a6 e4e5 d7d5");
  await moved(page);
  await drag(hand, page, "e5", "d6");
  expect(await moved(page)).toEqual([`fade ${settings.dragFadeMs}`]);
});

test("AC-6.7: a piece that still moves does not hold up the next press", async ({
  page,
}) => {
  await bothSides(page);
  await playAll(page, "e2e4 e7e5 g1f3");
  await expectShown(page, after(["e2", "e4"], ["e7", "e5"], ["g1", "f3"]));
});

test("AC-6.12: a piece you drag onto another fades it fast", async ({ page }) => {
  expect(settings.dragFadeMs).toBeLessThanOrEqual(ms / 2);
  await bothSides(page);
  await playAll(page, "e2e4 d7d5");
  await moved(page);
  await drag(hand, page, "e4", "d5");
  expect(await moved(page)).toEqual([`fade ${settings.dragFadeMs}`]);
  await expect(page.locator("[data-taken]")).toHaveCount(0);
});
