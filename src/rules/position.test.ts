import { describe, expect, test } from "vitest";
import { movePiece, type Position, type Square, startPosition } from "./index.ts";

const squares = [..."abcdefgh"].flatMap((file) =>
  [..."12345678"].map((rank) => `${file}${rank}` as Square),
);

/** A small seeded random number generator (mulberry32), so every run is the same. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("start position", () => {
  test("AC-1.1: all 32 pieces stand on their official squares", () => {
    const names = Object.entries(startPosition())
      .map(([square, piece]) => `${piece.color}${piece.type}${square}`)
      .sort();
    const expected = [
      ..."wra1 wnb1 wbc1 wqd1 wke1 wbf1 wng1 wrh1".split(" "),
      ..."bra8 bnb8 bbc8 bqd8 bke8 bbf8 bng8 brh8".split(" "),
      ...[..."abcdefgh"].flatMap((file) => [`wp${file}2`, `bp${file}7`]),
    ].sort();
    expect(names).toEqual(expected);
  });
});

describe("free movement", () => {
  test("AC-1.4: a piece replaces a piece of either colour", () => {
    const start = startPosition();
    for (const to of ["b1", "b8"] as const) {
      const next = movePiece(start, "a1", to);
      expect(next[to]).toEqual({ color: "w", type: "r" });
      expect(next.a1).toBeUndefined();
      expect(Object.keys(next)).toHaveLength(31);
    }
  });

  test("AC-1.5: an empty or equal square gives the same position back", () => {
    const start = startPosition();
    expect(movePiece(start, "e4", "e5")).toBe(start);
    expect(movePiece(start, "e2", "e2")).toBe(start);
  });

  test("AC-1.5: 10,000 random moves never lose, copy or change another piece", () => {
    const next = random(1);
    const pick = () => squares[Math.floor(next() * squares.length)] as Square;
    let position: Position = startPosition();
    let moved = 0;
    for (let i = 0; i < 10_000; i++) {
      // Start again when few pieces are left, so that moves keep happening.
      if (Object.keys(position).length < 8) position = startPosition();
      const from = pick();
      const to = pick();
      const before = { ...position };
      const after = movePiece(position, from, to);
      expect(position).toEqual(before);
      if (!before[from] || from === to) {
        expect(after).toBe(position);
      } else {
        moved++;
        const expected = { ...before, [to]: before[from] };
        delete expected[from];
        expect(after).toStrictEqual(expected);
      }
      position = after;
    }
    expect(moved).toBeGreaterThan(1000);
  });
});
