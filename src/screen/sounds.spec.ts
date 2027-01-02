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

const notes = (sound: keyof typeof settings.sounds.sets.tones.notes) =>
  settings.sounds.sets.tones.notes[sound].map((note) => note.frequency);

test("AC-2.11: a move, a capture and a check sound different", async ({ page }) => {
  expect(await page.evaluate(() => (window as unknown as { made: [] }).made.length)).toBe(
    0,
  );
  await bothSides(page);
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
  const all = Object.values(settings.sounds.sets.tones.notes).map((sound) =>
    JSON.stringify(sound),
  );
  expect(new Set(all).size).toBe(4);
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

const { sets } = settings.sounds;

test("AC-6.8: each set has four sounds of its own, unlike the other sets", () => {
  const all = Object.values(sets).flatMap(({ wave, click, notes }) =>
    Object.values(notes).map((sound) => JSON.stringify([wave, click, sound])),
  );
  expect(all).toHaveLength(8);
  expect(new Set(all).size).toBe(8);
});

/** The tones of a sound of this set. */
const tones = (set: keyof typeof sets, sound: keyof typeof sets.tones.notes) =>
  sets[set].notes[sound].map((note) => note.frequency);

test("AC-6.8: a chosen set is heard at once, and then in the game", async ({ page }) => {
  await bothSides(page);
  await page.getByRole("button", { name: "Options" }).click();
  for (const [set, name] of [
    ["wood", "Wood"],
    ["tones", "Tones"],
  ] as const) {
    await heard(page);
    await page.getByRole("button", { name }).click();
    expect(await heard(page)).toEqual(
      (["move", "capture", "check", "end"] as const).flatMap((one) => tones(set, one)),
    );
  }
  await page.getByRole("button", { name: "Wood" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await heard(page);
  await playAll(page, "e2e4");
  expect(await heard(page)).toEqual(tones("wood", "move"));
});

test("a capture in Tones is louder, higher and longer than a move", () => {
  const { move, capture } = sets.tones.notes;
  const highest = Math.max(...move.map((note) => note.frequency));
  for (const note of capture) {
    expect(note.frequency).toBeGreaterThan(highest);
    expect(note.loud).toBeGreaterThan(1);
  }
  const length = (notes: readonly { at: number; ms: number }[]) =>
    Math.max(...notes.map((note) => note.at + note.ms));
  expect(length(capture)).toBeGreaterThan(2 * length(move));
});
