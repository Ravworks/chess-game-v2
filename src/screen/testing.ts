// Helpers for the browser tests.
import { type CDPSession, expect, type Page } from "@playwright/test";
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";

export const START = Object.fromEntries(
  [..."abcdefgh"].flatMap((file, i) => {
    const type = "rnbqkbnr".charAt(i);
    return [
      [`${file}1`, `w${type}`],
      [`${file}2`, "wp"],
      [`${file}7`, "bp"],
      [`${file}8`, `b${type}`],
    ];
  }),
) as Record<string, string>;

/** The middle of a square on the screen, seen from the colour at the bottom. */
export async function centre(page: Page, square: Square, bottom: "w" | "b" = "w") {
  const box = await page.locator(".board").boundingBox();
  if (!box) throw new Error("there is no board");
  const size = box.width / 8;
  const column = "abcdefgh".indexOf(square.charAt(0));
  const row = 8 - Number(square.charAt(1));
  return {
    x: box.x + ((bottom === "w" ? column : 7 - column) + 0.5) * size,
    y: box.y + ((bottom === "w" ? row : 7 - row) + 0.5) * size,
    size,
  };
}

/**
 * Which piece the screen shows on which square. It is read from where each piece is
 * drawn, with which shape and in which colour, not from what the code says about it.
 */
export function shown(
  page: Page,
  bottom: "w" | "b" = "w",
): Promise<Record<string, string>> {
  return page.evaluate(
    ({ colors, bottom }) => {
      const rgb = (hex: string) =>
        `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
      const board = document.querySelector(".board") as Element;
      for (const animation of document.getAnimations()) animation.finish();
      const area = board.getBoundingClientRect();
      const size = area.width / 8;
      const found: Record<string, string> = {};
      for (const piece of board.querySelectorAll("use[data-at]")) {
        const box = piece.getBoundingClientRect();
        const column = Math.floor((box.x + box.width / 2 - area.x) / size);
        const row = Math.floor((box.y + box.height / 2 - area.y) / size);
        const square =
          bottom === "w"
            ? `${"abcdefgh".charAt(column)}${8 - row}`
            : `${"abcdefgh".charAt(7 - column)}${row + 1}`;
        if (found[square]) throw new Error(`two pieces are shown on ${square}`);
        const fill = getComputedStyle(piece).fill;
        const color =
          fill === rgb(colors.whitePiece)
            ? "w"
            : fill === rgb(colors.blackPiece)
              ? "b"
              : fill;
        found[square] = `${color}${piece.getAttribute("href")?.replace("#shape-", "")}`;
      }
      return found;
    },
    { colors: settings.colors, bottom },
  );
}

export async function expectShown(page: Page, expected: Record<string, string>) {
  await expect.poll(() => shown(page)).toEqual(expected);
}

/** The position after moving pieces, worked out apart from the code under test. */
export function after(...moves: [Square, Square][]): Record<string, string> {
  const position = { ...START };
  for (const [from, to] of moves) {
    position[to] = position[from] as string;
    delete position[from];
  }
  return position;
}

export type Point = { x: number; y: number };
export type Hand = {
  tap(point: Point): Promise<void>;
  down(point: Point): Promise<void>;
  move(point: Point): Promise<void>;
  up(): Promise<void>;
  /** The system takes the pointer away, as an incoming call or a gesture does. */
  cancel(): Promise<void>;
};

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

export async function tap(hand: Hand, page: Page, square: Square) {
  await hand.tap(await centre(page, square));
}

export async function drag(hand: Hand, page: Page, from: Square, to: Square) {
  await hand.down(await centre(page, from));
  await hand.move(await centre(page, to));
  await hand.up();
}

/** A point next to the board, where there is room on both screen sizes. */
export async function outside(page: Page): Promise<Point> {
  const box = await page.locator(".board").boundingBox();
  if (!box) throw new Error("there is no board");
  return box.x > 40
    ? { x: box.x - 30, y: box.y + box.height / 2 }
    : { x: box.x + box.width / 2, y: box.y - 40 };
}

export const chosen = (page: Page) =>
  page
    .locator("rect[data-chosen]")
    .evaluateAll((all) => all.map((one) => one.getAttribute("data-square")));

/** Every marked square, such as "e4 move" or "d5 capture". */
export const marked = (page: Page) =>
  page
    .locator("[data-mark]")
    .evaluateAll((all) =>
      all
        .map((one) => `${one.getAttribute("data-on")} ${one.getAttribute("data-mark")}`)
        .sort(),
    );

/** A mouse on the desktop, and a finger on the phone. */
export async function handFor(page: Page, hasTouch: boolean) {
  const touch = hasTouch ? await page.context().newCDPSession(page) : null;
  return { touch, hand: touch ? finger(page, touch) : mouse(page) };
}

/** Starts a game against a bot through the setup. */
export async function against(
  page: Page,
  bot: "Random" | "Greedy" | "Planner",
  colour: "White" | "Black" | "Random" = "White",
) {
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByRole("radio", { name: "Play against a bot" }).check();
  const press = (group: string, name: string) =>
    page.getByRole("group", { name: group }).getByRole("button", { name }).click();
  await press("Bot", bot);
  await press("Colour", colour);
  await page.getByRole("button", { name: "Start" }).click();
}

/** Chooses to move both sides, as milestone 2 did. */
export async function bothSides(page: Page) {
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByRole("radio", { name: "Move both sides yourself" }).check();
  await page.getByRole("button", { name: "Start" }).click();
}
