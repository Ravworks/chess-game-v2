// How pieces move, and "Options".
import { expect, type Page, test } from "@playwright/test";
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import {
  after,
  against,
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

const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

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
  expect(await moved(page)).toEqual([`fade ${ms}`]);
});

test("AC-6.7: a piece that still moves does not hold up the next press", async ({
  page,
}) => {
  await bothSides(page);
  await playAll(page, "e2e4 e7e5 g1f3");
  await expectShown(page, after(["e2", "e4"], ["e7", "e5"], ["g1", "f3"]));
});

test("AC-6.4: Options leaves the game as it is, and bots wait", async ({ page }) => {
  await against(page, "Random", "Black");
  await expect(page.getByRole("status")).toHaveText("Black to move");
  const before = await page.locator(".moves").innerText();
  await press(page, "Options").click();
  await press(page, "Wood").click();
  await press(page, "Done").click();
  expect(await page.locator(".moves").innerText()).toBe(before);
  await press(page, "New game").click();
  await page.getByRole("radio", { name: "Watch two bots" }).check();
  await press(page, "Start").click();
  await press(page, "Options").click();
  const waiting = await page
    .locator("[data-piece]")
    .evaluateAll((all) => all.map((one) => one.getAttribute("data-at")).join());
  await page.waitForTimeout(1300);
  expect(
    await page
      .locator("[data-piece]")
      .evaluateAll((all) => all.map((one) => one.getAttribute("data-at")).join()),
  ).toBe(waiting);
  await press(page, "Done").click();
  await expect(press(page, "Pause")).toBeVisible();
});

test("AC-6.10: the board, Options and the buttons fit without scrolling", async ({
  page,
}, info) => {
  const view = page.viewportSize();
  if (!view) throw new Error("there is no screen");
  const board = async () => (await page.locator(".board").boundingBox())?.width ?? 0;
  async function fits(parts: string[]) {
    for (const part of parts) {
      for (const one of await page.locator(part).all()) {
        const box = await one.boundingBox();
        if (!box) throw new Error(`${part} is not shown`);
        expect(box.x + box.width, part).toBeLessThanOrEqual(view?.width ?? 0);
        expect(box.y + box.height, part).toBeLessThanOrEqual(view?.height ?? 0);
      }
    }
    expect(
      await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ]),
    ).toEqual([view?.width, view?.height]);
    expect(await board()).toBeGreaterThanOrEqual(320);
  }
  await fits([".controls button", ".top button"]);
  await press(page, "Options").click();
  await fits([".options", ".options button", ".top button"]);
  await page.screenshot({
    path: `artifacts/screenshots/${info.project.name}-options-open.png`,
  });
});
