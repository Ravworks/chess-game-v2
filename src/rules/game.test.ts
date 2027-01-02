import { describe, expect, test } from "vitest";
import {
  allMoves,
  type Game,
  movesFrom,
  newGame,
  notation,
  type Promotion,
  play,
  type Square,
  search,
  startPosition,
} from "./index.ts";

const squares = [..."abcdefgh"].flatMap((file) =>
  [..."12345678"].map((rank) => `${file}${rank}` as Square),
);

/** Plays moves written as "e2e4", or "a7a8q" with a promotion. Each must be legal. */
function playAll(moves: string, start: Game = newGame()): Game {
  let game = start;
  for (const move of moves.split(" ")) {
    const promotion = move.charAt(4) as Promotion | "";
    const next = play(game, {
      from: move.slice(0, 2) as Square,
      to: move.slice(2, 4) as Square,
      ...(promotion && { promotion }),
    });
    expect(next, `${move} should be legal`).not.toBe(game);
    game = next;
  }
  return game;
}

const targets = (game: Game, from: Square) =>
  movesFrom(game, from)
    .map((move) => move.to)
    .sort();

describe("turns and legal moves", () => {
  test("AC-2.1: white moves first, the colours take turns", () => {
    const start = newGame();
    expect(start.turn).toBe("w");
    expect(start.position).toEqual(startPosition());
    expect(movesFrom(start, "e7")).toEqual([]);
    expect(play(start, { from: "e7", to: "e5" })).toBe(start);
    const next = playAll("e2e4", start);
    expect(next.turn).toBe("b");
    expect(movesFrom(next, "d2")).toEqual([]);
    expect(start.position.e2).toBeDefined(); // the earlier game is unchanged
  });

  test("AC-2.3: a move that is not legal gives the same game back", () => {
    const start = newGame();
    expect(play(start, { from: "e2", to: "e5" })).toBe(start);
    expect(play(start, { from: "e4", to: "e5" })).toBe(start);
    expect(play(start, { from: "a1", to: "a2" })).toBe(start);
    expect(play(start, { from: "e2", to: "e4", promotion: "q" })).toBe(start);
    expect(targets(start, "b1")).toEqual(["a3", "c3"]);
  });

  test("AC-2.3: a pinned piece and a king cannot expose the king", () => {
    const pinned = newGame("4r2k/8/8/8/8/8/4B3/4K3 w - - 0 1");
    expect(targets(pinned, "e2")).toEqual([]);
    const king = newGame("3r3k/8/8/8/8/8/8/4K3 w - - 0 1");
    expect(targets(king, "e1")).toEqual(["e2", "f1", "f2"]);
  });
});

describe("castling", () => {
  const both = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";

  test("AC-2.4: both sides for both colours, and the rook follows", () => {
    for (const [moves, king, rook] of [
      ["e1g1", "g1", "f1"],
      ["e1c1", "c1", "d1"],
      ["a1b1 e8g8", "g8", "f8"],
      ["a1b1 e8c8", "c8", "d8"],
    ] as const) {
      const game = playAll(moves, newGame(both));
      expect(game.position[king]?.type).toBe("k");
      expect(game.position[rook]?.type).toBe("r");
    }
  });

  test("AC-2.4: not out of, through or into check, or over a piece", () => {
    const castles = (fen: string) =>
      targets(newGame(fen), "e1").filter((to) => to === "g1" || to === "c1");
    expect(castles(both)).toEqual(["c1", "g1"]);
    expect(castles("4r2k/8/8/8/8/8/8/R3K2R w KQ - 0 1")).toEqual([]); // in check
    expect(castles("5r1k/8/8/8/8/8/8/R3K2R w KQ - 0 1")).toEqual(["c1"]); // through f1
    expect(castles("6rk/8/8/8/8/8/8/R3K2R w KQ - 0 1")).toEqual(["c1"]); // into g1
    expect(castles("3r3k/8/8/8/8/8/8/R3K2R w KQ - 0 1")).toEqual(["g1"]); // through d1
    // The rook may pass an attacked square: b1 is not on the king's way.
    expect(castles("1r5k/8/8/8/8/8/8/R3K2R w KQ - 0 1")).toEqual(["c1", "g1"]);
    expect(castles("7k/8/8/8/8/8/8/RN2K1NR w KQ - 0 1")).toEqual([]); // pieces between
  });

  test("AC-2.4: not after the king or rook has moved, even if it came back", () => {
    const king = playAll("e1e2 e8e7 e2e1 e7e8", newGame(both));
    expect(targets(king, "e1")).not.toContain("g1");
    expect(targets(king, "e1")).not.toContain("c1");
    const rook = playAll("h1h2 a8a7 h2h1 a7a8", newGame(both));
    expect(targets(rook, "e1")).toContain("c1");
    expect(targets(rook, "e1")).not.toContain("g1");
  });

  test("AC-2.4: not after the rook was taken, even if another takes its place", () => {
    const start = newGame("4k2r/8/8/7r/8/8/1B6/4K3 w k - 0 1");
    expect(targets(play(start, { from: "e1", to: "d2" }), "e8")).toContain("g8");
    // The bishop takes the rook on h8 and leaves, and the other rook goes there.
    const game = playAll("b2h8 h5h7 h8b2 h7h8 e1d2", start);
    expect(game.position.h8).toEqual({ color: "b", type: "r" });
    expect(targets(game, "e8")).not.toContain("g8");
  });
});

describe("en passant", () => {
  test("AC-2.5: on the very next move, taking the pawn that passed", () => {
    const game = playAll("e2e4 a7a6 e4e5 d7d5");
    expect(movesFrom(game, "e5")).toContainEqual({
      from: "e5",
      to: "d6",
      capture: true,
      captured: "p",
    });
    const next = playAll("e5d6", game);
    expect(next.position.d5).toBeUndefined();
    expect(next.position.d6).toEqual({ color: "w", type: "p" });
    expect(targets(playAll("h2h3 h7h6", game), "e5")).toEqual(["e6"]);
  });

  test("AC-2.5: for black too", () => {
    const game = playAll("a2a3 d7d5 a3a4 d5d4 e2e4 d4e3");
    expect(game.position.e4).toBeUndefined();
  });

  test("AC-2.5: not when it would leave the own king in check", () => {
    // Taking en passant would clear the fifth row between the king and the rook.
    const game = playAll("e2e4", newGame("8/8/8/8/k2p3R/8/4P3/4K3 w - - 0 1"));
    expect(targets(game, "d4")).toEqual(["d3"]);
  });
});

describe("promotion", () => {
  const ready = "1n5k/P7/8/8/8/8/7p/K7 w - - 0 1";

  test("AC-2.6: a pawn becomes a queen, rook, bishop or knight", () => {
    for (const type of ["q", "r", "b", "n"] as const) {
      const game = playAll(`a7a8${type}`, newGame(ready));
      expect(game.position.a8).toEqual({ color: "w", type });
      expect(playAll(`h2h1${type}`, game).position.h1).toEqual({ color: "b", type });
    }
    const taking = playAll("a7b8n", newGame(ready));
    expect(taking.position.b8).toEqual({ color: "w", type: "n" });
  });

  test("AC-2.6: not without a choice, and not into a king or pawn", () => {
    const start = newGame(ready);
    expect(play(start, { from: "a7", to: "a8" })).toBe(start);
    expect(movesFrom(start, "a7")).toHaveLength(8);
    for (const type of ["k", "p"]) {
      const promotion = type as Promotion;
      expect(play(start, { from: "a7", to: "a8", promotion })).toBe(start);
    }
  });
});

describe("check and the end of the game", () => {
  test("AC-2.7: the king in check is named, and only answers are legal", () => {
    expect(newGame().check).toBeNull();
    const game = playAll("e2e4 f7f6 d1h5");
    expect(game.check).toBe("e8");
    expect(game.ending).toBeNull();
    expect(targets(game, "a7")).toEqual([]);
    expect(targets(game, "g7")).toEqual(["g6"]);
    expect(playAll("g7g6", game).check).toBeNull();
  });

  test("AC-2.8: checkmate names the winner, and no piece moves afterwards", () => {
    const black = playAll("f2f3 e7e5 g2g4 d8h4");
    expect(black.ending).toEqual({ result: "checkmate", winner: "b" });
    expect(black.check).toBe("e1");
    for (const square of squares) expect(movesFrom(black, square)).toEqual([]);
    const white = playAll("e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7");
    expect(white.ending).toEqual({ result: "checkmate", winner: "w" });
  });

  test("AC-2.9: stalemate, reached by play", () => {
    const game = playAll(
      "e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 " +
        "d3h7 b8c8 f7g6 c8e6",
    );
    expect(game.ending).toEqual({ result: "draw", reason: "stalemate" });
    expect(game.check).toBeNull();
  });

  test("AC-2.9: too little material", () => {
    const draws = (fen: string) => newGame(fen).ending?.result === "draw";
    expect(draws("7k/8/8/8/8/8/8/K7 w - - 0 1")).toBe(true);
    expect(draws("7k/8/8/8/8/8/8/KN6 w - - 0 1")).toBe(true);
    expect(draws("7k/8/8/8/8/8/8/KB6 w - - 0 1")).toBe(true);
    expect(draws("5b1k/8/8/8/8/8/8/K1B5 w - - 0 1")).toBe(true); // same colour
    // Mate is still possible with these.
    expect(draws("6bk/8/8/8/8/8/8/K1B5 w - - 0 1")).toBe(false); // other colours
    expect(draws("7k/8/8/8/8/8/8/KNN5 w - - 0 1")).toBe(false);
    expect(draws("6nk/8/8/8/8/8/8/KN6 w - - 0 1")).toBe(false);
    expect(draws("7k/8/8/8/8/8/P7/K7 w - - 0 1")).toBe(false);
    const taken = playAll("a1b2", newGame("7k/8/8/8/8/8/1r6/K7 w - - 0 1"));
    expect(taken.ending).toEqual({ result: "draw", reason: "material" });
    expect(movesFrom(taken, "h8")).toEqual([]);
  });

  test("AC-2.9: the same position for the third time", () => {
    const round = "g1f3 g8f6 f3g1 f6g8";
    const twice = playAll(round);
    expect(twice.ending).toBeNull();
    const almost = playAll("g1f3 g8f6 f3g1", twice);
    expect(almost.ending).toBeNull();
    expect(playAll("f6g8", almost).ending).toEqual({
      result: "draw",
      reason: "repetition",
    });
  });

  test("AC-2.9: lost castling rights make it another position", () => {
    const start = newGame("r3k2r/7p/8/8/8/8/7P/R3K2R w KQkq - 0 1");
    const round = "e1e2 e8e7 e2e1 e7e8";
    const twice = playAll(`${round} ${round}`, start);
    expect(twice.ending).toBeNull(); // the first one had all castling rights
    expect(playAll("e1e2", twice).ending).toBeNull();
    expect(playAll("e1e2 e8e7", twice).ending?.result).toBe("draw");
  });

  test("AC-2.9: a possible en passant capture makes it another position", () => {
    // After d7d5, white may take en passant once, so that position differs.
    const passed = playAll("e2e4 g8f6 e4e5 d7d5");
    const again = playAll("g1f3 b8c6 f3g1 c6b8", passed);
    expect(playAll("g1f3 b8c6 f3g1 c6b8", again).ending).toBeNull();
    // After e2e4 no capture is possible, so that position counts from the start.
    const round = "g8f6 g1f3 f6g8 f3g1";
    const quiet = playAll(`e2e4 ${round}`);
    expect(quiet.ending).toBeNull();
    expect(playAll(round, quiet).ending?.result).toBe("draw");
  });

  test("AC-2.9: 50 moves by each side without a capture or pawn move", () => {
    const fen = "7k/8/8/8/8/8/P7/KR6 w - - 99 80";
    expect(newGame(fen).ending).toBeNull();
    expect(playAll("b1c1", newGame(fen)).ending).toEqual({
      result: "draw",
      reason: "fifty",
    });
    // A pawn move or a capture starts the count again.
    expect(playAll("a2a3", newGame(fen)).ending).toBeNull();
    const capture = newGame("7k/8/8/8/8/8/Pr6/KR6 w - - 99 80");
    expect(playAll("b1b2", capture).ending).toBeNull();
  });

  test("AC-2.9: checkmate on the last of those moves is still checkmate", () => {
    const mate = playAll("b1b8", newGame("7k/8/6K1/8/8/8/8/1R6 w - - 99 80"));
    expect(mate.ending).toEqual({ result: "checkmate", winner: "w" });
  });
});

describe("what bots use", () => {
  test("AC-3.5: a move tells which piece it takes, also en passant", () => {
    const game = playAll("e2e4 a7a6 e4e5 d7d5");
    const taking = allMoves(game).filter((move) => move.capture && move.from === "e5");
    expect(taking).toEqual([{ from: "e5", to: "d6", capture: true, captured: "p" }]);
    expect(allMoves(newGame()).some((move) => "captured" in move)).toBe(false);
  });

  test("AC-3.5: every type of taken piece is told, also by a promotion", () => {
    const taken = (fen: string) =>
      allMoves(newGame(fen))
        .filter((move) => move.capture)
        .map((move) => `${move.to} ${move.captured} ${move.promotion ?? ""}`.trim())
        .sort();
    expect(taken("7k/8/8/8/8/2b1n3/3P4/7K w - - 0 1")).toEqual(["c3 b", "e3 n"]);
    expect(taken("7k/8/8/8/8/2q1r3/3P4/7K w - - 0 1")).toEqual(["c3 q", "e3 r"]);
    expect(taken("1n5k/P7/8/8/8/8/8/7K w - - 0 1")).toEqual([
      "b8 n b",
      "b8 n n",
      "b8 n q",
      "b8 n r",
    ]);
  });

  test("AC-3.7: moves are written in chess notation", () => {
    const written = (fen: string, from: Square, to: Square) => {
      const game = newGame(fen);
      const move = allMoves(game).find((one) => one.from === from && one.to === to);
      return move && notation(game, move);
    };
    const both = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
    expect(written(both, "e1", "g1")).toBe("O-O");
    expect(written(both, "a1", "a8")).toBe("Rxa8+");
    // Two knights can go there, so it says which one.
    expect(written("7k/8/8/8/8/5N2/8/1N5K w - - 0 1", "b1", "d2")).toBe("Nbd2");
    expect(written("6k1/5ppp/8/8/8/8/8/R6K w - - 0 1", "a1", "a8")).toBe("Ra8#");
    const passing = "7k/8/8/3pP3/8/8/8/7K w - d6 0 1";
    expect(written(passing, "e5", "d6")).toBe("exd6");
    const pawn = newGame("8/P6k/8/8/8/8/8/7K w - - 0 1");
    const knight = allMoves(pawn).find((move) => move.promotion === "n");
    expect(knight && notation(pawn, knight)).toBe("a8=N");
  });

  test("AC-2.9: a finished game has no moves", () => {
    expect(allMoves(playAll("f2f3 e7e5 g2g4 d8h4"))).toEqual([]);
  });

  test("AC-3.6: a search can be undone, and sees check", () => {
    const position = search(playAll("f2f3 e7e5 g2g4"));
    const mate = position.moves().find((move) => move.to === "h4");
    if (!mate) throw new Error("there is no mate");
    expect(position.make(mate)).toBe(true);
    expect(position.inCheck()).toBe(true);
    expect(position.moves().filter((move) => position.make(move))).toEqual([]);
    position.undo();
    expect(position.inCheck()).toBe(false);
    expect(position.moves().length).toBeGreaterThan(20);
  });

  test("AC-3.6: a search does not make a move that leaves the king in check", () => {
    const position = search(newGame("4r2k/8/8/8/8/8/4B3/4K3 w - - 0 1"));
    const pinned = position.moves().find((move) => move.from === "e2");
    expect(pinned && position.make(pinned)).toBe(false);
    expect(position.moves().some((move) => move.from === "e2")).toBe(true);
    expect(position.moves(true)).toEqual([]);
  });
});

describe("draws in a search", () => {
  const make = (position: ReturnType<typeof search>, from: Square, to: Square) => {
    const move = position.moves().find((one) => one.from === from && one.to === to);
    expect(move && position.make(move), `${from}${to}`).toBe(true);
  };

  test("AC-3.6: sees a third repetition", () => {
    const position = search(playAll("g1f3 g8f6 f3g1 f6g8 g1f3 g8f6"));
    expect(position.drawn()).toBe(false);
    make(position, "f3", "g1");
    expect(position.drawn()).toBe(false);
    make(position, "f6", "g8");
    expect(position.drawn()).toBe(true);
  });

  test("AC-3.6: sees too little material and the 50 move rule", () => {
    const bare = search(newGame("8/8/8/3k4/3P4/8/8/K1B5 b - - 0 1"));
    make(bare, "d5", "d4");
    expect(bare.drawn()).toBe(true);
    const slow = search(newGame("2kr4/8/R7/6P1/8/5K2/4N3/8 w - - 99 126"));
    expect(slow.drawn()).toBe(false);
    make(slow, "f3", "g2");
    expect(slow.drawn()).toBe(true);
  });

  test("AC-3.6: checkmate on the last move is not a draw", () => {
    const position = search(newGame("6k1/5ppp/8/8/8/8/8/R6K w - - 99 80"));
    make(position, "a1", "a8");
    expect(position.drawn()).toBe(false);
  });
});
