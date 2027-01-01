// Moving pieces. The desktop project uses a mouse, and the phone project a finger.
import { type CDPSession, expect, type Page, test } from "@playwright/test";
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { after, centre, expectShown, START, shown } from "./testing.ts";

type Point = { x: number; y: number };
type Hand = {
  tap(point: Point): Promise<void>;
  down(point: Point): Promise<void>;
  move(point: Point): Promise<void>;
  up(): Promise<void>;
  /** The system takes the pointer away, as an incoming call or a gesture does. */
  cancel(): Promise<void>;
};

let hand: Hand;
let touch: CDPSession | null;

function mouse(page: Page): Hand {
  return {
    tap: (p) => page.mouse.click(p.x, p.y),
    down: async (p) => {
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
    },
    move: (p) => page.mouse.move(p.x, p.y, { steps: 5 }),
    up: () => page.mouse.up(),
    cancel: async () => {
      // A mouse is pointer 1 in Chromium.
      await page.locator(".board").dispatchEvent("pointercancel", { pointerId: 1 });
      await page.mouse.up();
    },
  };
}

function finger(page: Page, session: CDPSession): Hand {
  let at: Point = { x: 0, y: 0 };
  const send = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel") =>
    session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchStart" || type === "touchMove" ? [at] : [],
    });
  return {
    tap: (p) => page.touchscreen.tap(p.x, p.y),
    down: async (p) => {
      at = p;
      await send("touchStart");
    },
    move: async (p) => {
      const from = at;
      for (let step = 1; step <= 5; step++) {
        at = {
          x: from.x + ((p.x - from.x) * step) / 5,
          y: from.y + ((p.y - from.y) * step) / 5,
        };
        await send("touchMove");
      }
    },
    up: async () => {
      await send("touchEnd");
    },
    cancel: async () => {
      await send("touchCancel");
    },
  };
}

async function tap(page: Page, square: Square) {
  await hand.tap(await centre(page, square));
}

async function drag(page: Page, from: Square, to: Square) {
  await hand.down(await centre(page, from));
  await hand.move(await centre(page, to));
  await hand.up();
}

/** A point next to the board, where there is room on both screen sizes. */
async function outside(page: Page): Promise<Point> {
  const box = await page.locator(".board").boundingBox();
  if (!box) throw new Error("there is no board");
  return box.x > 40
    ? { x: box.x - 30, y: box.y + box.height / 2 }
    : { x: box.x + box.width / 2, y: box.y - 40 };
}

const chosen = (page: Page) =>
  page
    .locator("rect[data-chosen]")
    .evaluateAll((all) => all.map((one) => one.getAttribute("data-square")));

test.beforeEach(async ({ page, hasTouch }) => {
  await page.goto("/");
  touch = hasTouch ? await page.context().newCDPSession(page) : null;
  hand = touch ? finger(page, touch) : mouse(page);
});

test("AC-1.2: dragging puts a piece on any other square, without turns or rules", async ({
  page,
}) => {
  await drag(page, "e2", "e4");
  await drag(page, "e4", "e5"); // white again
  await drag(page, "a8", "d4"); // a rook jumps
  await drag(page, "a1", "h8");
  await expectShown(page, after(["e2", "e4"], ["e4", "e5"], ["a8", "d4"], ["a1", "h8"]));
});

test("AC-1.2: the piece follows the pointer while it is dragged", async ({
  page,
}, info) => {
  /** How far the middle of the drawing is from a point. */
  const offset = async (point: Point) => {
    const box = await page.locator('[data-at="g1"]').boundingBox();
    if (!box) throw new Error("there is no piece");
    return { x: box.x + box.width / 2 - point.x, y: box.y + box.height / 2 - point.y };
  };
  const from = await centre(page, "g1");
  // A drawing is not exactly in the middle of its square, so compare with the start.
  const atRest = await offset(from);
  await hand.down(from);
  const middle = await centre(page, "e4");
  const point = { x: middle.x + 7, y: middle.y - 5 };
  await hand.move(point);
  await expect
    .poll(async () => {
      const now = await offset(point);
      return Math.hypot(now.x - atRest.x, now.y - atRest.y);
    })
    .toBeLessThan(1);
  await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-drag.png` });
  await hand.up();
});

test("AC-1.3: choosing a piece and then a square moves it", async ({ page }, info) => {
  await tap(page, "b1");
  expect(await chosen(page)).toEqual(["b1"]);
  await expect(page.locator('rect[data-square="b1"]')).toHaveAttribute(
    "fill",
    settings.colors.chosenSquare,
  );
  await page.screenshot({
    path: `artifacts/screenshots/${info.project.name}-chosen.png`,
  });
  await tap(page, "c3");
  await expectShown(page, after(["b1", "c3"]));
  expect(await chosen(page)).toEqual([]);
});

test("AC-1.9: pressing on a marker picks up the piece of that square", async ({
  page,
}) => {
  const marker = await page.locator(".board text", { hasText: "a" }).boundingBox();
  if (!marker) throw new Error("there is no marker");
  await hand.down({ x: marker.x + marker.width / 2, y: marker.y + marker.height / 2 });
  await hand.move(await centre(page, "a4"));
  await hand.up();
  await expectShown(page, after(["a1", "a4"]));
});

test("AC-1.3: choosing the same piece again cancels", async ({ page }) => {
  await tap(page, "e2");
  await tap(page, "e2");
  expect(await chosen(page)).toEqual([]);
  await tap(page, "e4"); // an empty square chooses nothing
  expect(await chosen(page)).toEqual([]);
  await expectShown(page, START);
});

test("AC-1.4: a piece replaces a piece of either colour", async ({ page }) => {
  await drag(page, "d1", "d2");
  await drag(page, "d2", "d7");
  await tap(page, "a1");
  await tap(page, "a2");
  await tap(page, "a2");
  await tap(page, "h8");
  await expectShown(page, after(["d1", "d2"], ["d2", "d7"], ["a1", "a2"], ["a2", "h8"]));
  await expect(page.locator("[data-piece]")).toHaveCount(28);
});

test("AC-1.5: a piece dropped off the board or on its own square stays", async ({
  page,
}) => {
  await hand.down(await centre(page, "e2"));
  await hand.move(await outside(page));
  await hand.up();
  await expectShown(page, START);
  await hand.down(await centre(page, "e2"));
  await hand.move(await centre(page, "e4"));
  await hand.move(await centre(page, "e2"));
  await hand.up();
  await expectShown(page, START);
  expect(await chosen(page)).toEqual([]);
});

test("AC-1.5: a chosen piece stays when the press is released off the board", async ({
  page,
}) => {
  await tap(page, "a1");
  await hand.down(await centre(page, "a4"));
  await hand.move(await outside(page));
  await hand.up();
  await expectShown(page, START);
  expect(await chosen(page)).toEqual(["a1"]);
  await tap(page, "a4");
  await expectShown(page, after(["a1", "a4"]));
});

test("AC-1.5: an interrupted drag puts the piece back and the board goes on", async ({
  page,
}) => {
  await hand.down(await centre(page, "e2"));
  await hand.move(await centre(page, "e4"));
  await hand.cancel();
  await expectShown(page, START);

  await hand.down(await centre(page, "d2"));
  await hand.move(await centre(page, "d4"));
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await hand.up();
  await expectShown(page, START);

  await drag(page, "e2", "e4");
  await expectShown(page, after(["e2", "e4"]));
});

test("AC-1.5: a second finger or button during a drag changes nothing", async ({
  page,
}) => {
  const first = await centre(page, "e2");
  const over = await centre(page, "e4");
  const second = await centre(page, "d7");
  if (touch) {
    const send = (type: "touchStart" | "touchMove" | "touchEnd", points: object[]) =>
      touch?.send("Input.dispatchTouchEvent", { type, touchPoints: points as Point[] });
    await send("touchStart", [{ ...first, id: 1 }]);
    await send("touchMove", [{ ...over, id: 1 }]);
    await send("touchStart", [
      { ...over, id: 1 },
      { ...second, id: 2 },
    ]);
    await send("touchMove", [
      { ...over, id: 1 },
      { x: second.x, y: second.y + 60, id: 2 },
    ]);
    await send("touchEnd", []);
  } else {
    await hand.down(first);
    await hand.move(over);
    await page.mouse.down({ button: "right" });
    await page.mouse.up({ button: "right" });
    await hand.up();
    await page.mouse.click(second.x, second.y, { button: "right" });
    expect(await chosen(page)).toEqual([]);
  }
  await expectShown(page, after(["e2", "e4"]));
});

test("AC-1.5: quick input never loses, copies or freezes a piece", async ({ page }) => {
  // Seeded, so every run does the same. The test keeps its own idea of the board.
  let seed = 7;
  const random = (n: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  const position: Record<string, string> = { ...START };
  let picked: string | null = null;
  const move = (from: string, to: string) => {
    const piece = position[from];
    if (!piece || from === to) return;
    position[to] = piece;
    delete position[from];
  };
  const squares = await Promise.all(
    [..."abcdefgh"].flatMap((file) =>
      [..."12345678"].map(async (rank) => {
        const name = `${file}${rank}` as Square;
        return { name, ...(await centre(page, name)) };
      }),
    ),
  );
  const pick = () => {
    // Mostly squares with a piece, so that much happens.
    const full = squares.filter((square) => position[square.name]);
    const from = random(4) === 0 ? squares : full;
    return from[random(from.length)] as (typeof squares)[number];
  };

  for (let i = 0; i < 120; i++) {
    const kind = random(5);
    const a = pick();
    if (kind < 2) {
      await hand.tap(a);
      if (picked) {
        move(picked, a.name);
        picked = null;
      } else if (position[a.name]) picked = a.name;
      continue;
    }
    const b = pick();
    // A press that does not move is a tap, which the branch above covers.
    if (a.name === b.name) continue;
    await hand.down(a);
    await hand.move(b);
    if (kind === 4) await hand.cancel();
    else await hand.up();
    if (position[a.name]) {
      if (kind !== 4) move(a.name, b.name);
      picked = null;
    } else if (kind !== 4) {
      // Dragging from an empty square counts as a tap on it.
      if (picked) move(picked, a.name);
      picked = null;
    }
  }
  expect(await shown(page)).toEqual(position);
  expect(await chosen(page)).toEqual(picked ? [picked] : []);
});

test("AC-1.6: dragging a piece does not scroll the page", async ({ page }) => {
  // Make the page longer than the screen, so that there is something to scroll.
  await page.evaluate(() => {
    const spacer = document.createElement("div");
    spacer.style.height = "2000px";
    document.documentElement.append(spacer);
  });
  const scrolled = () => page.evaluate(() => window.scrollY);
  await drag(page, "e2", "e6");
  await expectShown(page, after(["e2", "e6"]));
  expect(await scrolled()).toBe(0);
  if (!touch) return;
  // The same swipe next to the board does scroll, so this test can see it.
  const start = await outside(page);
  await hand.down({ x: start.x, y: 600 });
  await hand.move({ x: start.x, y: 200 });
  await hand.up();
  await expect.poll(scrolled).toBeGreaterThan(0);
});

test("a move by two taps slides briefly, and a drag does not", async ({ page }) => {
  // Note every animation that the page starts.
  await page.evaluate(() => {
    const started: unknown[] = [];
    Object.assign(window, { started });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      started.push({ at: this.getAttribute("data-at"), options });
      return animate.call(this, frames, options);
    };
  });
  const started = () => page.evaluate(() => (window as { started?: unknown[] }).started);
  await drag(page, "e2", "e4");
  await expectShown(page, after(["e2", "e4"]));
  expect(await started()).toEqual([]);
  await tap(page, "d2");
  await tap(page, "d4");
  await expect
    .poll(started)
    .toEqual([{ at: "d4", options: { duration: settings.slideMs, easing: "ease-out" } }]);
});

test("a long press on the board opens no menu", async ({ page }) => {
  // dispatchEvent gives false when the page has stopped what the browser would do.
  const allowed = await page
    .locator(".board")
    .evaluate((board) =>
      board.dispatchEvent(
        new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
      ),
    );
  expect(allowed).toBe(false);
});
