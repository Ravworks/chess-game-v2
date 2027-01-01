// Helpers for the browser tests.
import { expect, type Page } from "@playwright/test";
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

/** The middle of a square on the screen, with white at the bottom. */
export async function centre(page: Page, square: Square) {
  const box = await page.locator(".board").boundingBox();
  if (!box) throw new Error("there is no board");
  const size = box.width / 8;
  return {
    x: box.x + ("abcdefgh".indexOf(square.charAt(0)) + 0.5) * size,
    y: box.y + (8 - Number(square.charAt(1)) + 0.5) * size,
    size,
  };
}

/**
 * Which piece the screen shows on which square. It is read from where each piece is
 * drawn, with which shape and in which colour, not from what the code says about it.
 */
export function shown(page: Page): Promise<Record<string, string>> {
  return page.evaluate((colors) => {
    const rgb = (hex: string) =>
      `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
    const board = document.querySelector(".board") as Element;
    for (const animation of document.getAnimations()) animation.finish();
    const area = board.getBoundingClientRect();
    const size = area.width / 8;
    const found: Record<string, string> = {};
    for (const piece of board.querySelectorAll("use")) {
      const box = piece.getBoundingClientRect();
      const column = Math.floor((box.x + box.width / 2 - area.x) / size);
      const row = Math.floor((box.y + box.height / 2 - area.y) / size);
      const square = `${"abcdefgh".charAt(column)}${8 - row}`;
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
  }, settings.colors);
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
