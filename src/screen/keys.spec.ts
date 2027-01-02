// The keys of a computer.
import { expect, type Page, test } from "@playwright/test";
import {
  after,
  against,
  bothSides,
  expectShown,
  handFor,
  START,
  tap,
} from "./testing.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("/?seed=1");
});

const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const squares = (page: Page) => press(page, "Squares");

async function move(page: Page, hasTouch: boolean, from: "e2", to: "e4") {
  const { hand } = await handFor(page, hasTouch);
  await tap(hand, page, from);
  await tap(hand, page, to);
}

test("AC-6.1: U takes a move back, S shows the squares and N opens a new game", async ({
  page,
  hasTouch,
}) => {
  await bothSides(page);
  await page.keyboard.press("u"); // nothing to take back yet
  await expectShown(page, START);
  await move(page, hasTouch, "e2", "e4");
  await expectShown(page, after(["e2", "e4"]));
  await page.keyboard.press("u");
  await expectShown(page, START);
  await page.keyboard.press("s");
  await expect(squares(page)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Shift+S");
  await expect(squares(page)).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("n");
  await expect(page.getByRole("region", { name: "New game" })).toBeVisible();
});

test("AC-6.2: a held key acts once, and with Ctrl, Alt or Cmd it does nothing", async ({
  page,
}) => {
  await page.keyboard.down("s");
  await page.keyboard.down("s"); // the second one counts as held down
  await page.keyboard.up("s");
  await expect(squares(page)).toHaveAttribute("aria-pressed", "true");
  for (const key of ["Control+s", "Alt+s", "Meta+s", "Control+n"]) {
    await page.keyboard.press(key);
  }
  await expect(squares(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "New game" })).toBeHidden();
});

test("AC-6.2: in New game and a replay only S still does something", async ({
  page,
  hasTouch,
}) => {
  await bothSides(page);
  await move(page, hasTouch, "e2", "e4");
  await page.keyboard.press("n");
  await page.keyboard.press("u");
  await page.keyboard.press("s");
  await expect(squares(page)).toHaveAttribute("aria-pressed", "true");
  await press(page, "Back").click();
  await expectShown(page, after(["e2", "e4"]));
  await press(page, "Restart").click();
  await press(page, "Replay").click();
  await page.keyboard.press("n");
  await page.keyboard.press("u");
  await page.keyboard.press("s");
  await expect(squares(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("region", { name: "New game" })).toBeHidden();
  await expect(page.getByRole("status")).toHaveText("Replay: step 0 of 1");
});

test("AC-6.1, AC-6.2: between two bots Space pauses and plays, and presses nothing else", async ({
  page,
}) => {
  await press(page, "New game").click();
  await page.getByRole("radio", { name: "Watch two bots" }).check();
  await press(page, "Start").click();
  // The focus is on a button that Space would otherwise press.
  await squares(page).focus();
  await page.keyboard.press("Space");
  await expect(press(page, "Play")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(press(page, "Pause")).toBeVisible();
  await expect(squares(page)).toHaveAttribute("aria-pressed", "false");
});

test("AC-6.2: against a bot Space is the browser's", async ({ page }) => {
  await against(page, "Random");
  await squares(page).focus();
  await page.keyboard.press("Space");
  await expect(squares(page)).toHaveAttribute("aria-pressed", "true");
});

test("AC-6.3: the buttons name their keys", async ({ page }) => {
  await expect(press(page, "Undo")).toHaveAttribute("title", "Undo (U)");
  await expect(squares(page)).toHaveAttribute("title", "Squares (S)");
  await expect(press(page, "New game")).toHaveAttribute("title", "New game (N)");
  await expect(page.locator(".watch button").first()).toHaveAttribute(
    "title",
    "Pause (Space)",
  );
});
