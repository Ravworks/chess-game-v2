// A button answers a press.
import { expect, test } from "@playwright/test";
import { handFor } from "./testing.ts";

test("AC-6.9: a button visibly answers while it is pressed", async ({
  page,
  hasTouch,
}) => {
  await page.goto("/");
  const { hand } = await handFor(page, hasTouch);
  const button = page.getByRole("button", { name: "Squares" });
  const looks = () =>
    button.evaluate((one) => {
      const { transform, filter } = getComputedStyle(one);
      return `${transform} ${filter}`;
    });
  const box = await button.boundingBox();
  if (!box) throw new Error("there is no button");
  expect(await looks()).toBe("none none");
  await hand.down({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await expect.poll(looks).toBe("matrix(0.94, 0, 0, 0.94, 0, 0) brightness(1.35)");
  await hand.up();
  await expect.poll(looks).toBe("none none");
});
