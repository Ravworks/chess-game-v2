import { Chess, SQUARES } from "chess.js";
import { describe, expect, test } from "vitest";
import { allMoves, type Game, newGame, play, reach, type Square } from "./index.ts";

function playAll(moves: string, start: Game = newGame()): Game {
  let game = start;
  for (const move of moves.split(" ")) {
    const next = play(game, {
      from: move.slice(0, 2) as Square,
      to: move.slice(2, 4) as Square,
    });
    expect(next, `${move} should be legal`).not.toBe(game);
    game = next;
  }
  return game;
}

const list = (squares: ReadonlySet<Square>) => [...squares].sort().join(" ");

describe("the squares a side can move to or guards", () => {
  test("AC-5.2: at the start, each side has its first three rows, and no king", () => {
    const rows = (numbers: string) =>
      [..."abcdefgh"].flatMap((file) => [...numbers].map((rank) => `${file}${rank}`));
    // The rooks' corners are guarded by nothing.
    const white = rows("1234").filter((one) => !["a1", "e1", "h1"].includes(one));
    const black = rows("5678").filter((one) => !["a8", "e8", "h8"].includes(one));
    expect(list(reach(newGame(), "w"))).toBe(white.sort().join(" "));
    expect(list(reach(newGame(), "b"))).toBe(black.sort().join(" "));
  });

  test("AC-5.2: after 1. e4, e5 and d5 are both sides'", () => {
    const game = playAll("e2e4");
    for (const colour of ["w", "b"] as const) {
      expect(reach(game, colour)).toContain("e5");
      expect(reach(game, colour)).toContain("d5");
    }
  });

  test("AC-5.3: a pawn guards its empty diagonals, and steps forward", () => {
    const squares = reach(newGame("4k3/8/8/8/8/8/3P4/7K w - - 0 1"), "w");
    expect(list(squares)).toBe("c3 d3 d4 e3 g1 g2 h2");
  });

  test("AC-5.3: a pinned piece still guards, and cannot move elsewhere", () => {
    // The knight on e2 is pinned by the rook on e8.
    const game = newGame("k3r3/8/8/8/8/8/4N3/4K3 w - - 0 1");
    const squares = reach(game, "w");
    for (const square of ["c1", "c3", "d4", "f4", "g3", "g1"] as const) {
      expect(squares).toContain(square);
    }
  });

  test("AC-5.3: check takes away moves, but no guarded square", () => {
    const game = playAll("e2e4 d7d5 f1b5");
    const black = reach(game, "b");
    // The two ways out of check that are not guarded anyway.
    expect(black).toContain("c6");
    expect(black).toContain("d7");
    // Still guarded, though nothing may go there now.
    expect(black).toContain("e4");
    // A pawn could step here, but that does not get out of check, and nothing guards it.
    expect(black).not.toContain("h5");
    expect(black).toContain("a6"); // the knight on b8 still guards it
  });

  test("AC-5.3: castling counts the king's square", () => {
    const squares = reach(newGame("4k3/8/8/8/8/8/8/4K2R w K - 0 1"), "w");
    expect(squares).toContain("g1");
  });

  test("AC-5.3: en passant counts only for the side whose turn it is", () => {
    const game = playAll("e2e4 a7a6 e4e5 d7d5");
    expect(reach(game, "w")).toContain("d6");
    expect(() => reach(game, "b")).not.toThrow();
  });

  test("AC-5.3: a king's square is never one, and a finished game has none", () => {
    const check = playAll("e2e4 d7d5 f1b5");
    expect(reach(check, "w")).not.toContain("e8");
    const mate = playAll("f2f3 e7e5 g2g4 d8h4");
    expect(reach(mate, "w").size).toBe(0);
    expect(reach(mate, "b").size).toBe(0);
  });

  test("AC-5.2: in random games it is the legal moves and every guarded square", () => {
    let state = 1;
    const random = () => {
      state = (state * 48271) % 2147483647;
      return state / 2147483647;
    };
    let checked = 0;
    for (let one = 0; one < 8; one++) {
      let game = newGame();
      for (let ply = 0; ply < 80 && !game.ending; ply++) {
        const moves = allMoves(game);
        game = play(game, moves[Math.floor(random() * moves.length)] as never);
        if (ply % 7 || game.ending) continue;
        checked++;
        for (const colour of ["w", "b"] as const) {
          expect(list(reach(game, colour)), game.fen).toBe(list(expected(game, colour)));
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});

/** The same another way: puts an opposing queen on each square and tries to take it. */
function expected(game: Game, colour: "w" | "b"): Set<Square> {
  const fields = game.fen.split(" ");
  if (colour !== game.turn) fields.splice(1, 3, colour, fields[2] as string, "-");
  const fen = fields.join(" ");
  const load = () => new Chess(fen, { skipValidation: true });
  const found = new Set<Square>(
    load()
      .moves({ verbose: true })
      .map((move) => move.to),
  );
  for (const square of SQUARES) {
    const chess = load();
    chess.remove(square);
    chess.put({ type: "q", color: colour === "w" ? "b" : "w" }, square);
    const taken = (
      chess as unknown as {
        _moves(options: { legal: boolean }): { to: number }[];
      }
    )
      ._moves({ legal: false })
      .some(
        ({ to }) =>
          to === (8 - Number(square[1])) * 16 + "abcdefgh".indexOf(square[0] as string),
      );
    if (taken) found.add(square);
  }
  for (const [square, piece] of Object.entries(game.position)) {
    if (piece.type === "k") found.delete(square as Square);
  }
  return found;
}
