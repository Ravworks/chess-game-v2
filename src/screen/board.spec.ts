import { expect, test } from "@playwright/test";
import { settings } from "../settings.ts";
import { expectShown, START } from "./testing.ts";

const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("AC-1.1: the page opens with all pieces in place, white at the bottom", async ({
  page,
}, info) => {
  await expectShown(page, START);
  await expect(page.locator(".board use")).toHaveCount(32);
  // Each kind of piece of each colour has its own drawing.
  const drawings = await page
    .locator(".board symbol")
    .evaluateAll((all) => all.map((symbol) => symbol.innerHTML));
  expect(new Set(drawings).size).toBe(12);
  // The bottom right square is light, and the bottom left one dark.
  const box = await page.locator(".board").boundingBox();
  if (!box) throw new Error("there is no board");
  const fillAt = (x: number) =>
    page.evaluate(
      ([px, py]) =>
        getComputedStyle(document.elementFromPoint(px as number, py as number) as Element)
          .fill,
      [x, box.y + box.height - 2],
    );
  expect(await fillAt(box.x + box.width - 2)).toBe(rgb(settings.colors.lightSquare));
  expect(await fillAt(box.x + 2)).toBe(rgb(settings.colors.darkSquare));
  await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-start.png` });
});

test("AC-1.6: the whole board is visible without scrolling", async ({ page }) => {
  const view = page.viewportSize();
  const box = await page.locator(".board").boundingBox();
  if (!box || !view) throw new Error("there is no board");
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  expect(box.width).toBe(box.height);
  // It uses the room there is, and the page has nothing to scroll to.
  expect(box.width).toBeGreaterThan(Math.min(view.width, view.height) * 0.9);
  const size = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ]);
  expect(size).toEqual([view.width, view.height]);
});

test("AC-1.9: columns a to h and rows 1 to 8 are marked on the edge squares", async ({
  page,
}) => {
  const board = await page.locator(".board").boundingBox();
  if (!board) throw new Error("there is no board");
  const size = board.width / 8;
  const labels = page.locator(".board text");
  await expect(labels).toHaveCount(16);
  // Where each one is drawn, as a column from the left and a row from the top.
  const found: string[] = [];
  for (const label of await labels.all()) {
    const box = await label.boundingBox();
    if (!box) throw new Error("a label is not visible");
    const column = Math.floor((box.x + box.width / 2 - board.x) / size);
    const row = Math.floor((box.y + box.height / 2 - board.y) / size);
    found.push(`${await label.textContent()} ${column},${row}`);
    // Large enough to read, also on the phone.
    expect(box.height).toBeGreaterThanOrEqual(9);
  }
  const files = [..."abcdefgh"].map((file, column) => `${file} ${column},7`);
  const ranks = [..."12345678"].map((rank) => `${rank} 0,${8 - Number(rank)}`);
  expect(found.sort()).toEqual([...files, ...ranks].sort());
});

test("AC-1.9: the markers are clear on both square colours", () => {
  /** The contrast between two colours, as the web accessibility guidelines count it. */
  const light = (hex: string) =>
    [1, 3, 5]
      .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((sum, c, i) => sum + c * ([0.2126, 0.7152, 0.0722][i] as number), 0);
  const { colors } = settings;
  for (const square of [
    colors.lightSquare,
    colors.darkSquare,
    colors.chosenSquare,
    colors.checkSquare,
    colors.lastLightSquare,
    colors.lastDarkSquare,
  ]) {
    const [low, high] = [light(square), light(settings.coordinates.color)].sort(
      (a, b) => a - b,
    ) as [number, number];
    expect((high + 0.05) / (low + 0.05)).toBeGreaterThan(4.5);
  }
});

test("AC-6.6: the pieces are the Classic set, white and black", async ({ page }) => {
  // The main shape of each knight has the colour of its side.
  const fill = (piece: string) =>
    page
      .locator(`.board symbol#piece-${piece} path`)
      .first()
      .evaluate((path) => getComputedStyle(path).fill);
  expect(await fill("wn")).toBe("rgb(255, 255, 255)");
  expect(await fill("bn")).toBe("rgb(0, 0, 0)");
});

test("AC-6.6: New game credits the pieces", async ({ page }) => {
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.getByText("Cburnett and others, CC BY-SA 3.0")).toBeInViewport();
});
