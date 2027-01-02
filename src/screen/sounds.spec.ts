// The sounds.
import { expect, type Page, test } from "@playwright/test";
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { bothSides, type Hand, handFor, tap } from "./testing.ts";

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
  await bothSides(page);
  await heard(page); // the buttons that started the game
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
  expect(new Set(all).size).toBe(5); // the four of the game, and a press
});

test("AC-2.11: the end of the game has its own sound", async ({ page }) => {
  await bothSides(page);
  await playAll(page, "f2f3 e7e5 g2g4");
  await heard(page);
  await playAll(page, "d8h4");
  expect(await heard(page)).toEqual(notes("end"));
});

test("AC-2.11: sound comes back after the phone interrupted it", async ({ page }) => {
  await bothSides(page);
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
  await bothSides(page);
  await playAll(page, "e2e4 e7e5");
  await expect(page.getByRole("status")).toHaveText("White to move");
  await expect(page.locator('[data-at="e5"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("AC-6.8: a capture is louder, higher and longer than a move", () => {
  const { move, capture } = settings.sounds.notes;
  const highest = Math.max(...move.map((note) => note.frequency));
  for (const note of capture) {
    expect(note.frequency).toBeGreaterThan(highest);
    expect(note.loud).toBeGreaterThan(1);
  }
  const length = (notes: readonly { at: number; ms: number }[]) =>
    Math.max(...notes.map((note) => note.at + note.ms));
  expect(length(capture)).toBeGreaterThan(2 * length(move));
});

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

test("AC-6.13: a button and its key give a short, soft sound", async ({ page }) => {
  const { move, press } = settings.sounds.notes;
  expect(press).toHaveLength(1);
  expect(press[0].loud).toBeLessThanOrEqual(0.3);
  expect(press[0].ms).toBeLessThan(move[0].ms / 2);
  await button(page, "Squares").click();
  expect(await heard(page)).toEqual(notes("press"));
  await page.keyboard.press("s");
  expect(await heard(page)).toEqual(notes("press"));
  // A button that is off does nothing, and is silent, as its key is.
  await page.keyboard.press("u");
  expect(await heard(page)).toEqual([]);
});

test("AC-6.13: a replay never gives two sounds at once, and its slider none of its own", async ({
  page,
}) => {
  await bothSides(page);
  await playAll(page, "e2e4 e7e5");
  await button(page, "Restart").click();
  await button(page, "Replay").click();
  await heard(page);
  // A step on sounds as the move does, and a step back as a button.
  await button(page, "One move on").click();
  expect(await heard(page)).toEqual(notes("move"));
  await button(page, "One move back").click();
  expect(await heard(page)).toEqual(notes("press"));
  await page.keyboard.press("ArrowRight");
  expect(await heard(page)).toEqual(notes("move"));
  await page.keyboard.press("ArrowLeft");
  expect(await heard(page)).toEqual(notes("press"));
  // Dragging back makes no sound at all.
  await page.getByRole("slider").fill("2");
  await heard(page);
  await page.getByRole("slider").fill("0");
  expect(await heard(page)).toEqual([]);
});

test("AC-6.13: every choice in New game ticks once", async ({ page }) => {
  await button(page, "New game").click();
  await heard(page);
  // By the words beside the dot and by the dot itself, also on the one already chosen.
  for (const name of ["Move both sides yourself", "Watch two bots"]) {
    await page.getByText(name).click();
    expect(await heard(page)).toEqual(notes("press"));
  }
  await page.getByRole("radio", { name: "Play against a bot" }).click();
  expect(await heard(page)).toEqual(notes("press"));
  await page.getByRole("radio", { name: "Play against a bot" }).click();
  expect(await heard(page)).toEqual(notes("press"));
  for (const group of ["Bot", "Colour"]) {
    for (const one of await page
      .getByRole("group", { name: group })
      .getByRole("button")
      .all()) {
      await one.click();
      expect(await heard(page)).toEqual(notes("press"));
    }
  }
});

test("AC-6.13: a move tapped in the list ticks in a replay, and only there", async ({
  page,
}) => {
  await bothSides(page);
  await playAll(page, "e2e4 e7e5 g1f3");
  await heard(page);
  const move = (ply: number) => page.locator(`.moves [data-ply="${ply}"]`);
  await move(1).click(); // nothing happens in a game
  expect(await heard(page)).toEqual([]);
  await button(page, "Restart").click();
  await button(page, "Replay").click();
  await heard(page);
  await move(3).click();
  expect(await heard(page)).toEqual(notes("press"));
});
