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
  // The six kinds of piece each have their own drawing.
  const drawings = await page
    .locator(".board symbol")
    .evaluateAll((all) => all.map((symbol) => symbol.innerHTML));
  expect(new Set(drawings).size).toBe(6);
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
