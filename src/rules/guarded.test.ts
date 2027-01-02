import { Chess, SQUARES } from "chess.js";
import { describe, expect, test } from "vitest";
import {
  allMoves,
  type Game,
  guarded,
  guards,
  newGame,
  play,
  type Square,
} from "./index.ts";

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

describe("the squares a side guards", () => {
  test("AC-5.2: at the start, each side guards three rows, but for the corners", () => {
    const rows = (numbers: string) =>
      [..."abcdefgh"].flatMap((file) => [...numbers].map((rank) => `${file}${rank}`));
    // The rooks' corners are guarded by nothing, and a king's square never counts.
    const white = rows("123").filter((one) => !["a1", "e1", "h1"].includes(one));
    const black = rows("678").filter((one) => !["a8", "e8", "h8"].includes(one));
    expect(list(guarded(newGame(), "w"))).toBe(white.sort().join(" "));
    expect(list(guarded(newGame(), "b"))).toBe(black.sort().join(" "));
  });

  test("AC-5.2: after 1. e4 e6, d5 is both sides', and e5 neither's", () => {
    const game = playAll("e2e4 e7e6");
    for (const colour of ["w", "b"] as const) {
      expect(guarded(game, colour)).toContain("d5");
      expect(guarded(game, colour)).not.toContain("e5");
    }
  });

  test("AC-5.3: a pawn guards its diagonals, not the squares ahead", () => {
    const squares = guarded(newGame("4k3/8/8/8/8/8/3P4/7K w - - 0 1"), "w");
    expect(list(squares)).toBe("c3 e3 g1 g2 h2");
  });

  test("AC-5.3: a pinned piece still guards", () => {
    // The knight on e2 is pinned by the rook on e8.
    const squares = guarded(newGame("k3r3/8/8/8/8/8/4N3/4K3 w - - 0 1"), "w");
    for (const square of ["c1", "c3", "d4", "f4", "g3", "g1"] as const) {
      expect(squares).toContain(square);
    }
  });

  test("AC-5.3: check takes no guarded square away, and adds none", () => {
    const black = guarded(playAll("e2e4 d7d5 f1b5"), "b");
    expect(black).toContain("e4");
    expect(black).toContain("c6"); // by the knight and the b7 pawn
    expect(black).not.toContain("h5"); // a pawn could only step there
  });

  test("AC-5.3: castling marks nothing of its own", () => {
    // Without the rook on h1, nothing would guard g1, castling or not.
    const squares = guarded(newGame("4k3/8/8/8/8/8/8/R3K3 w Q - 0 1"), "w");
    expect(squares).not.toContain("g1");
    // The king could castle to c1, which the rook guards anyway; e2 is only the king's.
    expect(squares).toContain("e2");
  });

  test("AC-5.3: a king's square is never one, and a finished game has none", () => {
    expect(guarded(playAll("e2e4 d7d5 f1b5"), "w")).not.toContain("e8");
    const mate = playAll("f2f3 e7e5 g2g4 d8h4");
    expect(guarded(mate, "w").size).toBe(0);
    expect(guarded(mate, "b").size).toBe(0);
  });

  test("AC-5.14: the pieces that guard a square, of each side", () => {
    // The pinned knight on e2 and the king both guard d1 or d4.
    const game = newGame("k3r3/8/8/8/8/8/4N3/3QK3 w - - 0 1");
    expect([...guards(game, "d4", "w")].sort()).toEqual(["d1", "e2"]);
    expect([...guards(game, "e2", "w")].sort()).toEqual(["d1", "e1"]);
    expect(guards(game, "e2", "b")).toEqual(["e8"]);
    // Nothing for a king's square, or once the game is over.
    expect(guards(game, "e1", "w")).toEqual([]);
    expect(guards(playAll("f2f3 e7e5 g2g4 d8h4"), "h4", "b")).toEqual([]);
  });

  test("AC-5.2: in random games it is every square where a piece could be taken", () => {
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
          expect(list(guarded(game, colour)), game.fen).toBe(
            list(expected(game, colour)),
          );
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});

/** The same another way: puts an opposing queen on each square and tries to take it. */
function expected(game: Game, colour: "w" | "b"): Set<Square> {
  const fields = game.fen.split(" ");
  // The side that takes is to move, and there is no en passant.
  fields.splice(1, 3, colour, fields[2] as string, "-");
  const found = new Set<Square>();
  for (const square of SQUARES) {
    if (game.position[square]?.type === "k") continue;
    const chess = new Chess(fields.join(" "), { skipValidation: true });
    chess.remove(square);
    chess.put({ type: "q", color: colour === "w" ? "b" : "w" }, square);
    const index = (8 - Number(square[1])) * 16 + "abcdefgh".indexOf(square.charAt(0));
    const taken = (
      chess as unknown as {
        _moves(options: { legal: boolean }): { to: number }[];
      }
    )
      ._moves({ legal: false })
      .some(({ to }) => to === index);
    if (taken) found.add(square);
  }
  return found;
}
