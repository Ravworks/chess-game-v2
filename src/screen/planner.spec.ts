// Playing against Planner on the built page.
import { expect, test } from "@playwright/test";
import { handFor, tap } from "./testing.ts";

test("AC-3.3, AC-3.6: Planner answers and shows what it expects", async ({
  page,
  hasTouch,
}, info) => {
  await page.goto("/?seed=1");
  const { hand } = await handFor(page, hasTouch);
  await page.getByRole("button", { name: "Planner" }).click();
  await tap(hand, page, "e2");
  await tap(hand, page, "e4");
  await expect(page.getByRole("status")).toHaveText("White to move");
  await expect(page.locator(".panel h2")).toHaveText(
    "Planner: points it expects to be ahead",
  );
  await expect(page.locator(".panel li")).toHaveCount(5);
  await page.screenshot({
    path: `artifacts/screenshots/${info.project.name}-planner.png`,
    animations: "disabled",
  });
});
