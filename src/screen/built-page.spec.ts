// The built file itself, as it is published (D-4).
import { readdirSync, readFileSync } from "node:fs";
import { expect, type Frame, test } from "@playwright/test";

test("AC-1.7: the built page is one HTML file that asks nothing of other hosts", async ({
  page,
}) => {
  expect(readdirSync("dist", { recursive: true })).toEqual(["index.html"]);
  const requests: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("data:")) requests.push(request.url());
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator('[data-at="e2"]').waitFor();
  const box = await page.locator('rect[data-square="e2"]').boundingBox();
  if (!box) throw new Error("there is no square");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.click(box.x + box.width / 2, box.y - box.height * 1.5);
  await expect(page.locator('[data-at="e4"]')).toHaveCount(1);
  await page.waitForLoadState("networkidle");
  expect(requests).toEqual([new URL("/", page.url()).href]);
});

test("AC-1.7: the built page works when browser storage is blocked", async ({ page }) => {
  // A sandboxed frame without its own origin, where storage throws.
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setContent(
    '<iframe sandbox="allow-scripts" style="width:360px;height:640px;border:0"></iframe>',
  );
  await page.locator("iframe").evaluate(
    (frame, html) => {
      (frame as HTMLIFrameElement).srcdoc = html;
    },
    readFileSync("dist/index.html", "utf8"),
  );
  const inside = page.frameLocator("iframe");
  await expect(inside.locator("[data-piece]")).toHaveCount(32);
  const frame = page.frames()[1] as Frame;
  const blocked = await frame.evaluate(() =>
    ["localStorage", "sessionStorage"].map((name) => {
      try {
        void window[name as "localStorage"].length;
        return false;
      } catch {
        return true;
      }
    }),
  );
  expect(blocked).toEqual([true, true]);
  await inside.locator('rect[data-square="e2"]').click({ force: true });
  await inside.locator('rect[data-square="e4"]').click({ force: true });
  await expect(inside.locator('[data-at="e4"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});
