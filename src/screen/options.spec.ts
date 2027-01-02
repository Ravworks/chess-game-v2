// "Options": the ways of moving.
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
  START,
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
      const what =
        this.tagName === "ellipse"
          ? "shadow"
          : this.hasAttribute("data-taken")
            ? "fade"
            : "piece";
      const ms = typeof options === "number" ? options : Number(options?.duration);
      moved.push({ what, ms });
      return animate.call(this, frames, options);
    };
  });
  await page.goto("/?seed=1");
  ({ hand } = await handFor(page, hasTouch));
});

/** What moved since the last time this was asked, such as "piece 140". */
const moved = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { moved: { what: string; ms: number }[] }).moved
      .splice(0)
      .map(({ what, ms }) => `${what} ${ms}`)
      .sort(),
  );

const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function choose(page: Page, name: "Quick" | "Soft" | "Lift") {
  await press(page, "Options").click();
  await press(page, name).click();
  await press(page, "Done").click();
  await moved(page);
}

async function playAll(page: Page, moves: string) {
  for (const move of moves.split(" ")) {
    await tap(hand, page, move.slice(0, 2) as Square);
    await tap(hand, page, move.slice(2, 4) as Square);
  }
}

const { quick, soft, lift } = settings.movements;

test("AC-6.7: no way of moving takes longer than 0.3 seconds", () => {
  for (const { ms } of Object.values(settings.movements)) {
    expect(ms).toBeLessThanOrEqual(300);
  }
});

test("AC-6.7: Quick slides, Soft also fades a taken piece, and Lift adds a shadow", async ({
  page,
}) => {
  await bothSides(page);
  await playAll(page, "e2e4 d7d5");
  await moved(page);
  await playAll(page, "e4d5");
  expect(await moved(page)).toEqual([`piece ${quick.ms}`]);
  await choose(page, "Soft");
  await playAll(page, "d8d5");
  expect(await moved(page)).toEqual([`fade ${soft.ms}`, `piece ${soft.ms}`]);
  await press(page, "Undo").click();
  await choose(page, "Lift");
  await playAll(page, "d8d5");
  expect(await moved(page)).toEqual([
    `fade ${lift.ms}`,
    `piece ${lift.ms}`,
    `shadow ${lift.ms}`,
  ]);
  await expect(page.locator("[data-taken]")).toHaveCount(0);
});

test("AC-6.7: en passant fades the pawn beside, and a dragged piece comes down", async ({
  page,
}) => {
  await bothSides(page);
  await choose(page, "Lift");
  await playAll(page, "e2e4 a7a6 e4e5 d7d5");
  await moved(page);
  await drag(hand, page, "e5", "d6");
  expect(await moved(page)).toEqual([`fade ${lift.ms}`, `piece ${settings.settleMs}`]);
  await expect(page.locator(".shadows > *")).toHaveCount(0);
});

test("AC-6.7: Lift holds up a chosen piece, and puts it down again", async ({ page }) => {
  await bothSides(page);
  await choose(page, "Lift");
  await tap(hand, page, "e2");
  await expect(page.locator(".shadows > *")).toHaveCount(1);
  await tap(hand, page, "e2");
  await expect(page.locator(".shadows > *")).toHaveCount(0);
  await expectShown(page, START);
});

test("AC-6.7: a piece that still moves does not hold up the next press", async ({
  page,
}) => {
  await bothSides(page);
  await choose(page, "Soft");
  await playAll(page, "e2e4 e7e5 g1f3");
  await expectShown(page, after(["e2", "e4"], ["e7", "e5"], ["g1", "f3"]));
});

test("AC-6.4: Options starts with what the game has, and a choice shows itself", async ({
  page,
}) => {
  await press(page, "Options").click();
  await expect(press(page, "Quick")).toHaveAttribute("aria-pressed", "true");
  await moved(page);
  await press(page, "Lift").click();
  // Before the first move, a knight shows it.
  expect(await moved(page)).toEqual([`piece ${lift.ms}`, `shadow ${lift.ms}`]);
  await press(page, "Done").click();
  await expectShown(page, START);
  await press(page, "Options").click();
  await expect(press(page, "Lift")).toHaveAttribute("aria-pressed", "true");
});

test("AC-6.4: Options leaves the game as it is, and bots wait", async ({ page }) => {
  await against(page, "Random", "Black");
  await expect(page.getByRole("status")).toHaveText("Black to move");
  const before = await page.locator(".moves").innerText();
  await press(page, "Options").click();
  await press(page, "Soft").click();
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

test("AC-6.7: with Lift, a piece chosen by a tap travels on without coming down first", async ({
  page,
}) => {
  await bothSides(page);
  await choose(page, "Lift");
  const width = () =>
    page
      .locator('[data-piece="wp"][data-at="e2"], [data-piece="wp"][data-at="e4"]')
      .evaluate((pawn) => pawn.getBoundingClientRect().width);
  const down = await width();
  await tap(hand, page, "e2");
  const held = await width();
  expect(held).toBeCloseTo(down * lift.lift, 0);
  // From here on every movement stands still, to be looked at.
  await page.evaluate(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options);
      animation.pause();
      return animation;
    };
  });
  await tap(hand, page, "e4");
  /** How wide the pawn is when this much of its way is done, as a part of all of it. */
  const at = async (part: number) => {
    await page.locator('[data-at="e4"]').evaluate((pawn, part) => {
      const [animation] = pawn.getAnimations();
      if (!animation) throw new Error("the pawn does not move");
      animation.currentTime = Number(animation.effect?.getTiming().duration) * part;
    }, part);
    return width();
  };
  const widths = [await at(0), await at(0.25), await at(0.5), await at(0.75)];
  widths.push(await at(0.999));
  // It starts as high as it was held, never rises and falls again, and ends down.
  expect(widths[0]).toBeCloseTo(held, 0);
  for (const [i, one] of widths.entries()) {
    if (i) expect(one).toBeLessThanOrEqual((widths[i - 1] as number) + 0.5);
  }
  expect(widths.at(-1)).toBeCloseTo(down, 0);
});
