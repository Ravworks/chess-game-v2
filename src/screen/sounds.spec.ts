// The sounds, and the three styles of move marks.
import { expect, type Page, test } from "@playwright/test";
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { type Hand, handFor, marked, tap } from "./testing.ts";

let hand: Hand;

test.beforeEach(async ({ page, hasTouch }) => {
  // Note every tone the page starts, and every audio system it makes.
  await page.addInitScript(() => {
    const heard: number[] = [];
    const made: unknown[] = [];
    Object.assign(window, { heard, made });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      heard.push(Math.round(this.frequency.value));
      start.call(this, when);
    };
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        made.push(this);
      }
    };
  });
  await page.goto("/");
  ({ hand } = await handFor(page, hasTouch));
});

async function playAll(page: Page, moves: string) {
  for (const move of moves.split(" ")) {
    await tap(hand, page, move.slice(0, 2) as Square);
    await tap(hand, page, move.slice(2, 4) as Square);
  }
}

/** The tones since the last time this was asked. */
const heard = (page: Page) =>
  page.evaluate(() => (window as unknown as { heard: number[] }).heard.splice(0));

const notes = (sound: keyof typeof settings.sounds.notes) =>
  settings.sounds.notes[sound].map((note) => note.frequency);

test("AC-2.11: a move, a capture and a check sound different", async ({ page }) => {
  expect(await page.evaluate(() => (window as unknown as { made: [] }).made.length)).toBe(
    0,
  );
  await tap(hand, page, "e2");
  expect(await heard(page)).toEqual([]); // choosing a piece is silent
  await tap(hand, page, "e4");
  expect(await heard(page)).toEqual(notes("move"));
  await playAll(page, "d7d5");
  await heard(page);
  await playAll(page, "e4d5");
  expect(await heard(page)).toEqual(notes("capture"));
  await playAll(page, "g7g6");
  await heard(page);
  await playAll(page, "f1b5");
  expect(await heard(page)).toEqual(notes("check"));
  const running = await page.evaluate(() =>
    (window as unknown as { made: AudioContext[] }).made.map((one) => one.state),
  );
  expect(running).toEqual(["running"]);
  const all = Object.values(settings.sounds.notes).map((sound) => JSON.stringify(sound));
  expect(new Set(all).size).toBe(4);
});

test("AC-2.11: the end of the game has its own sound", async ({ page }) => {
  await playAll(page, "f2f3 e7e5 g2g4");
  await heard(page);
  await playAll(page, "d8h4");
  expect(await heard(page)).toEqual(notes("end"));
});

test("AC-2.11: sound comes back after the phone interrupted it", async ({ page }) => {
  await playAll(page, "e2e4");
  // Safari on an iPhone has this state after a call, or after leaving the app.
  await page.evaluate(() => {
    const context = (window as unknown as { made: AudioContext[] }).made[0];
    Object.defineProperty(context, "state", { get: () => "interrupted" });
    Object.assign(window, { resumed: 0 });
    (context as AudioContext).resume = async () => {
      (window as unknown as { resumed: number }).resumed++;
    };
  });
  await tap(hand, page, "e7");
  expect(
    await page.evaluate(() => (window as unknown as { resumed: number }).resumed),
  ).toBeGreaterThan(0);
});

test("AC-2.11: the game works without sound", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.AudioContext = class {
      constructor() {
        throw new Error("no audio here");
      }
    } as unknown as typeof AudioContext;
  });
  await page.reload();
  await playAll(page, "e2e4 e7e5");
  await expect(page.getByRole("status")).toHaveText("White to move");
  await expect(page.locator('[data-at="e5"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("the move marks can be shown in three styles", async ({ page }, info) => {
  await playAll(page, "e2e4 d7d5");
  await tap(hand, page, "e4");
  const looks: string[] = [];
  for (const name of ["Dots", "Tint", "Corners"]) {
    const button = page.getByRole("button", { name });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('[aria-pressed="true"]')).toHaveCount(1);
    // The chosen piece stays chosen, and a capture looks different from a move.
    expect(await marked(page)).toEqual(["d5 capture", "e5 move"]);
    const [capture, move] = await Promise.all(
      ["d5", "e5"].map((square) =>
        page
          .locator(`[data-on="${square}"]`)
          .evaluate((one) => [
            one.getAttribute("fill"),
            Math.round((one as SVGGeometryElement).getTotalLength() * 100),
          ]),
      ),
    );
    expect(capture).not.toEqual(move);
    looks.push(await page.locator('[data-on="d5"]').evaluate((one) => one.tagName));
    await page.screenshot({
      path: `artifacts/screenshots/${info.project.name}-marks-${name.toLowerCase()}.png`,
      animations: "disabled",
    });
  }
  expect(looks).toEqual(["circle", "rect", "path"]);
});
