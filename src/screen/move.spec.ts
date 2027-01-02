// Moving pieces. The desktop project uses a mouse, and the phone project a finger.
import { type CDPSession, expect, test } from "@playwright/test";
import { movesFrom, newGame, play, type Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import {
  after,
  bothSides,
  centre,
  chosen,
  drag,
  expectShown,
  type Hand,
  handFor,
  outside,
  type Point,
  START,
  shown,
  tap,
} from "./testing.ts";

let hand: Hand;
let touch: CDPSession | null;

test.beforeEach(async ({ page, hasTouch }) => {
  await page.goto("/");
  await bothSides(page);
  ({ hand, touch } = await handFor(page, hasTouch));
});

test("AC-1.2: dragging moves a piece", async ({ page }) => {
  await drag(hand, page, "e2", "e4");
  await drag(hand, page, "e7", "e5");
  await drag(hand, page, "g1", "f3");
  await expectShown(page, after(["e2", "e4"], ["e7", "e5"], ["g1", "f3"]));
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
  await tap(hand, page, "b1");
  expect(await chosen(page)).toEqual(["b1"]);
  await expect(page.locator('rect[data-square="b1"]')).toHaveAttribute(
    "fill",
    settings.colors.chosenSquare,
  );
  await page.screenshot({
    path: `artifacts/screenshots/${info.project.name}-chosen.png`,
  });
  await tap(hand, page, "c3");
  await expectShown(page, after(["b1", "c3"]));
  expect(await chosen(page)).toEqual([]);
});

test("AC-1.9: pressing on a marker picks up the piece of that square", async ({
  page,
}) => {
  const marker = await page.locator(".board text", { hasText: "b" }).boundingBox();
  if (!marker) throw new Error("there is no marker");
  await hand.down({ x: marker.x + marker.width / 2, y: marker.y + marker.height / 2 });
  await hand.move(await centre(page, "a3"));
  await hand.up();
  await expectShown(page, after(["b1", "a3"]));
});

test("AC-1.3: choosing the same piece again cancels", async ({ page }) => {
  await tap(hand, page, "e2");
  await tap(hand, page, "e2");
  expect(await chosen(page)).toEqual([]);
  await tap(hand, page, "e4"); // an empty square chooses nothing
  expect(await chosen(page)).toEqual([]);
  await expectShown(page, START);
});

test("AC-1.4: a piece that takes another replaces it", async ({ page }) => {
  await drag(hand, page, "e2", "e4");
  await drag(hand, page, "d7", "d5");
  await drag(hand, page, "e4", "d5");
  await tap(hand, page, "d8");
  await tap(hand, page, "d5");
  await expectShown(page, after(["e2", "e4"], ["d7", "d5"], ["e4", "d5"], ["d8", "d5"]));
  await expect(page.locator("[data-piece]")).toHaveCount(30);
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
  await tap(hand, page, "b1");
  await hand.down(await centre(page, "a3"));
  await hand.move(await outside(page));
  await hand.up();
  await expectShown(page, START);
  expect(await chosen(page)).toEqual(["b1"]);
  await tap(hand, page, "a3");
  await expectShown(page, after(["b1", "a3"]));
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

  await drag(hand, page, "e2", "e4");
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
  // Seeded, so every run does the same. The test follows along with its own game.
  let seed = 7;
  const random = (n: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  let game = newGame();
  let picked: Square | null = null;
  let played = 0;
  const own = (square: Square) => game.position[square]?.color === game.turn;
  const move = (from: Square, to: Square) => {
    const legal = movesFrom(game, from).find((one) => one.to === to);
    if (!legal) return;
    game = play(game, legal);
    played++;
  };
  const tapped = (square: Square) => {
    if (own(square)) picked = picked === square ? null : square;
    else {
      if (picked) move(picked, square);
      picked = null;
    }
  };
  const squares = await Promise.all(
    [..."abcdefgh"].flatMap((file) =>
      [..."12345678"].map(async (rank) => {
        const name = `${file}${rank}` as Square;
        return { name, ...(await centre(page, name)) };
      }),
    ),
  );
  const any = <T>(all: readonly T[]) => all[random(all.length)] as T;

  for (let i = 0; i < 150; i++) {
    const kind = random(5);
    // Mostly a piece that can move and a square it may move to, so that much happens.
    const able = squares.filter((square) => movesFrom(game, square.name).length > 0);
    const a = random(4) === 0 || able.length === 0 ? any(squares) : any(able);
    const targets = movesFrom(game, a.name).map((one) => one.to);
    const target = targets.length === 0 ? a.name : any(targets);
    const b =
      random(4) === 0 || targets.length === 0
        ? any(squares)
        : (squares.find((one) => one.name === target) as (typeof squares)[number]);
    if (kind < 2) {
      for (const one of [a, b]) {
        await hand.tap(one);
        tapped(one.name);
      }
      continue;
    }
    // A press that does not move is a tap, which the branch above covers.
    if (a.name === b.name) continue;
    await hand.down(a);
    await hand.move(b);
    if (kind === 4) await hand.cancel();
    else await hand.up();
    if (own(a.name)) {
      if (kind !== 4) move(a.name, b.name);
      picked = null;
    }
    // Sliding from what cannot be picked up to another square does nothing.
  }
  const expected = Object.fromEntries(
    Object.entries(game.position).map(([at, one]) => [at, `${one.color}${one.type}`]),
  );
  expect(played).toBeGreaterThan(40);
  expect(await shown(page)).toEqual(expected);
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
  await drag(hand, page, "e2", "e4");
  await expectShown(page, after(["e2", "e4"]));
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
  await drag(hand, page, "e2", "e4");
  await expectShown(page, after(["e2", "e4"]));
  expect(await started()).toEqual([]);
  await tap(hand, page, "e7");
  await tap(hand, page, "e5");
  await expect.poll(started).toEqual([
    {
      at: "e5",
      options: { duration: settings.movement.ms, easing: settings.movement.easing },
    },
  ]);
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
