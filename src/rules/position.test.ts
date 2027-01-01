import { describe, expect, test } from "vitest";
import { startPosition } from "./index.ts";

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
