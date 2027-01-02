// Counts all games of a few moves from the standard test positions, and compares with
// the published numbers: https://www.chessprogramming.org/Perft_Results
import { expect, test } from "vitest";
import {
  type Game,
  movesFrom,
  newGame,
  play,
  type Search,
  type Square,
  search,
} from "./index.ts";

const legal = (game: Game) =>
  (Object.keys(game.position) as Square[]).flatMap((from) => movesFrom(game, from));

function perft(game: Game, depth: number): number {
  const moves = legal(game);
  if (depth === 1) return moves.length;
  return moves.reduce((sum, move) => sum + perft(play(game, move), depth - 1), 0);
}

const positions: [string, string, number[]][] = [
  [
    "the start",
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    [20, 400, 8902, 197281],
  ],
  [
    "Kiwipete",
    "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
    [48, 2039, 97862],
  ],
  ["a rook ending", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812, 43238]],
  [
    "promotions",
    "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
    [6, 264, 9467],
  ],
  [
    "a middle game",
    "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
    [44, 1486, 62379],
  ],
];

test.each(positions)("AC-2.12: perft from %s", { timeout: 60_000 }, (_, fen, counts) => {
  counts.forEach((count, i) => {
    expect(perft(newGame(fen), i + 1)).toBe(count);
  });
});

function perftSearch(position: Search, depth: number): number {
  const moves = position.moves();
  if (depth === 1) return moves.length;
  return moves.reduce((sum, move) => {
    position.make(move);
    const count = perftSearch(position, depth - 1);
    position.undo();
    return sum + count;
  }, 0);
}

test.each(positions)(
  "AC-2.12: perft by search from %s",
  { timeout: 60_000 },
  (_, fen, counts) => {
    const position = search(newGame(fen));
    counts.forEach((count, i) => {
      expect(perftSearch(position, i + 1)).toBe(count);
    });
  },
);
