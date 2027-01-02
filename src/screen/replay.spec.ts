// Replay of the last game.
import { expect, type Page, test } from "@playwright/test";
import type { Square } from "../rules/index.ts";
import {
  after,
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
  await page.goto("/?seed=1");
  ({ hand } = await handFor(page, hasTouch));
});

const status = (page: Page) => page.getByRole("status");
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const current = (page: Page) => page.locator('.moves [aria-current="step"]');
const options = (page: Page) => page.locator(".panel li");

async function playAll(page: Page, moves: string) {
  for (const move of moves.split(" ")) {
    await tap(hand, page, move.slice(0, 2) as Square);
    await tap(hand, page, move.slice(2, 4) as Square);
  }
}

/** White is checkmated after two moves each. */
const MATE = "f2f3 e7e5 g2g4 d8h4";
const afterMate = after(["f2", "f3"], ["e7", "e5"], ["g2", "g4"], ["d8", "h4"]);

const save = (page: Page, project: string, name: string) =>
  page.screenshot({
    path: `artifacts/screenshots/${project}-${name}.png`,
    animations: "disabled",
  });

test("AC-5.7, AC-5.8: the buttons step through the last game", async ({ page }, info) => {
  await expect(button(page, "Replay")).toBeDisabled();
  await bothSides(page);
  await playAll(page, MATE);
  await button(page, "Replay").click();
  await expect(status(page)).toHaveText("Replay: step 0 of 4");
  await expectShown(page, START);
  await expect(button(page, "One move back")).toBeDisabled();
  await button(page, "One move on").click();
  await expectShown(page, after(["f2", "f3"]));
  await expect(current(page)).toHaveText("f3");
  await expect(page.locator("rect[data-last]")).toHaveCount(2);
  await button(page, "To the end").click();
  await expectShown(page, afterMate);
  await expect(status(page)).toContainText("Checkmate");
  await expect(button(page, "One move on")).toBeDisabled();
  await button(page, "One move back").click();
  await expectShown(page, after(["f2", "f3"], ["e7", "e5"], ["g2", "g4"]));
  await button(page, "To the start").click();
  await expectShown(page, START);
  // A move in the list.
  await page.locator('.moves [data-ply="2"]').click();
  await expectShown(page, after(["f2", "f3"], ["e7", "e5"]));
  // The squares work here too.
  await page.getByRole("button", { name: /^Squares/ }).click();
  await expect(page.locator("[data-guarded]")).not.toHaveCount(0);
  await save(page, info.project.name, "replay");
});

const slider = (page: Page) => page.getByRole("slider", { name: "Move in the replay" });

test("AC-5.8: the slider drags through the game, and follows the rest", async ({
  page,
}, info) => {
  await bothSides(page);
  await playAll(page, MATE);
  await button(page, "Replay").click();
  await expect(slider(page)).toHaveValue("0");
  const box = await slider(page).boundingBox();
  if (!box) throw new Error("there is no slider");
  const y = box.y + box.height / 2;
  // With a mouse or a finger, from the left end to the right one and back to the middle.
  await hand.down({ x: box.x + 2, y });
  await hand.move({ x: box.x + box.width - 2, y });
  await expectShown(page, afterMate);
  await expect(status(page)).toContainText("Checkmate");
  await hand.move({ x: box.x + box.width / 2, y });
  await hand.up();
  await expect(status(page)).toHaveText("Replay: step 2 of 4");
  await expectShown(page, after(["f2", "f3"], ["e7", "e5"]));
  await expect(current(page)).toHaveText("e5");
  await save(page, info.project.name, "replay-slider");
  await button(page, "One move on").click();
  await expect(slider(page)).toHaveValue("3");
  await page.locator('.moves [data-ply="1"]').click();
  await expect(slider(page)).toHaveValue("1");
  // On the slider itself, a key steps once, not twice.
  await slider(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider(page)).toHaveValue("2");
  await expect(status(page)).toHaveText("Replay: step 2 of 4");
});

test("AC-5.8: the arrow keys and the wheel step too", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "a phone has neither");
  await bothSides(page);
  await playAll(page, MATE);
  await button(page, "Replay").click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(status(page)).toHaveText("Replay: step 2 of 4");
  await page.keyboard.press("ArrowLeft");
  await expect(status(page)).toHaveText("Replay: step 1 of 4");
  await page.keyboard.press("End");
  await expectShown(page, afterMate);
  await page.keyboard.press("Home");
  await expectShown(page, START);
  await page.locator(".board").hover();
  await page.mouse.wheel(0, 100);
  await expect(status(page)).toHaveText("Replay: step 1 of 4");
  await page.mouse.wheel(0, -100);
  await expect(status(page)).toHaveText("Replay: step 0 of 4");
});

test("AC-5.8: keys and a wheel that are the browser's are left to it", async ({
  page,
}) => {
  await bothSides(page);
  await playAll(page, MATE);
  await button(page, "Replay").click();
  await button(page, "One move on").click();
  // Whether the page took each one for itself. Sent by hand, so that nothing zooms.
  const taken = await page.evaluate(() => {
    const board = document.querySelector(".board") as Element;
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"].flatMap((key) =>
      ["altKey", "ctrlKey", "metaKey"].map(
        (held) => new KeyboardEvent("keydown", { key, [held]: true, cancelable: true }),
      ),
    );
    const wheels = ["ctrlKey", "metaKey"].map(
      (held) => new WheelEvent("wheel", { deltaY: 100, [held]: true, cancelable: true }),
    );
    for (const event of keys) document.body.dispatchEvent(event);
    for (const event of wheels) board.dispatchEvent(event);
    return [...keys, ...wheels].filter((event) => event.defaultPrevented).length;
  });
  expect(taken).toBe(0);
  await expect(status(page)).toHaveText("Replay: step 1 of 4");
});

test("AC-5.6, AC-5.9: arrows can be drawn in a replay, and a step clears them", async ({
  page,
}) => {
  await bothSides(page);
  await playAll(page, MATE);
  await button(page, "Replay").click();
  await button(page, "Arrows").click();
  for (const step of ["One move on", "One move back"]) {
    await drag(hand, page, "b1", "c3");
    await expect(page.locator('[data-arrow="b1c3"]')).toHaveCount(1);
    await button(page, step).click();
    await expect(page.locator("[data-arrow]")).toHaveCount(0);
  }
});

test("AC-5.9: a replay shows the options of the bot's moves", async ({ page }) => {
  await playAll(page, "e2e4");
  await expect(options(page)).toHaveCount(5);
  const seen = await options(page).allTextContents();
  await button(page, "Restart").click();
  await button(page, "Replay").click();
  await button(page, "One move on").click(); // yours
  await expect(options(page)).toHaveCount(0);
  await expect(page.locator("[data-badge]")).toHaveCount(0);
  await button(page, "One move on").click();
  await expect(options(page)).toHaveText(seen);
  await expect(page.locator("[data-badge]")).not.toHaveCount(0);
});

test("AC-5.9: a replay of a game as black is seen from black's side", async ({
  page,
}) => {
  await button(page, "New game").click();
  await page
    .getByRole("group", { name: "Colour" })
    .getByRole("button", { name: "Black" })
    .click();
  await button(page, "Start").click();
  await expect(options(page)).toHaveCount(5);
  await button(page, "New game").click();
  await page
    .getByRole("group", { name: "Colour" })
    .getByRole("button", { name: "White" })
    .click();
  await button(page, "Start").click();
  await button(page, "Replay").click();
  // h1 is at the top on the left when black is at the bottom.
  await expect(page.locator('rect[data-square="h1"]')).toHaveAttribute("y", "0");
  await button(page, "Back").click();
  await expect(page.locator('rect[data-square="h1"]')).toHaveAttribute("y", "7");
});

test("AC-5.10: nothing moves in a replay, and Back returns to the game", async ({
  page,
}) => {
  await bothSides(page);
  await playAll(page, MATE);
  await button(page, "Restart").click();
  await playAll(page, "d2d4");
  await button(page, "Replay").click();
  await drag(hand, page, "e2", "e4");
  await tap(hand, page, "d2");
  await tap(hand, page, "d4");
  await expectShown(page, START);
  await button(page, "Back").click();
  await expectShown(page, after(["d2", "d4"]));
  await expect(status(page)).toHaveText("Black to move");
  await playAll(page, "d7d5");
  await expectShown(page, after(["d2", "d4"], ["d7", "d5"]));
});

test("AC-5.10: bots wait during a replay, and stay paused if they were", async ({
  page,
}) => {
  await playAll(page, "e2e4");
  await expect(options(page)).toHaveCount(5);
  await button(page, "New game").click();
  await page.getByRole("radio", { name: "Watch two bots" }).check();
  await button(page, "Start").click();
  await button(page, "Replay").click();
  await page.waitForTimeout(1500);
  await expect(status(page)).toHaveText("Replay: step 0 of 2");
  await button(page, "Back").click();
  await expect(button(page, "Pause")).toBeVisible();
  await expect(page.locator(".moves li")).not.toHaveCount(0);
  await button(page, "Pause").click();
  await button(page, "Replay").click();
  await button(page, "Back").click();
  await expect(button(page, "Play")).toBeVisible();
});

test("AC-5.11: the last game is there after the page is opened again", async ({
  page,
}) => {
  await bothSides(page);
  await playAll(page, "e2e4 e7e5");
  await page.reload();
  await expectShown(page, START);
  await button(page, "Replay").click();
  await button(page, "To the end").click();
  await expectShown(page, after(["e2", "e4"], ["e7", "e5"]));
});

test("AC-5.11: spoilt storage stops nothing", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("chess", "{nonsense"));
  await page.reload();
  await expect(button(page, "Replay")).toBeDisabled();
  await bothSides(page);
  await playAll(page, "e2e4");
  await expectShown(page, after(["e2", "e4"]));
});

/** Nothing is off the screen or on top of the board, and the page does not scroll. */
async function expectAllFits(page: Page) {
  const view = page.viewportSize() ?? { width: 0, height: 0 };
  const board = await page.locator(".board").boundingBox();
  if (!board) throw new Error("there is no board");
  expect(board.width).toBeGreaterThanOrEqual(320);
  for (const one of await page.locator("button:visible, input:visible, .status").all()) {
    const box = await one.boundingBox();
    if (!box) throw new Error("it is not shown");
    const name = await one.textContent();
    expect(box.x, `${name}`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${name}`).toBeLessThanOrEqual(view.width);
    expect(box.y + box.height, `${name}`).toBeLessThanOrEqual(view.height);
    const apart =
      box.x + box.width <= board.x ||
      box.x >= board.x + board.width ||
      box.y + box.height <= board.y ||
      box.y >= board.y + board.height;
    expect(apart, `${name} is on the board`).toBe(true);
  }
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  ).toEqual([view.width, view.height]);
}

test("AC-5.12: everything fits in a game, a replay and with two bots", async ({
  page,
}, info) => {
  await bothSides(page);
  await playAll(page, MATE);
  await expectAllFits(page);
  await button(page, "Replay").click();
  await button(page, "To the end").click();
  await expectAllFits(page);
  await button(page, "Back").click();
  await button(page, "New game").click();
  await page.getByRole("radio", { name: "Watch two bots" }).check();
  await button(page, "Start").click();
  await expect(options(page)).toHaveCount(5);
  await button(page, "Pause").click();
  await page.getByRole("button", { name: /^Squares/ }).click();
  await expectAllFits(page);
  await save(page, info.project.name, "watch-squares");
});
