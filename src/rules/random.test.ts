// Plays the game for a long time without a screen, by doing random legal moves.
import { expect, test } from "vitest";
import { type Game, newGame, play } from "./index.ts";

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

/** What is wrong with a game that follows from `before`, or null. */
function problem(game: Game, before: Game): string | null {
  const pieces = Object.values(game.position);
  for (const color of ["w", "b"] as const) {
    const count = (all: typeof pieces) => all.filter((p) => p.color === color).length;
    if (pieces.filter((p) => p.color === color && p.type === "k").length !== 1) {
      return "not one king";
    }
    if (count(pieces) > count(Object.values(before.position))) return "a piece more";
  }
  if (game.turn === before.turn) return "the turn did not change";
  if (!game.ending && game.moves.length === 0) return "stuck";
  return null;
}

// Fewer games while building, and all of them on GitHub, which sets CI (D-9).
const GAMES = process.env.CI ? 1000 : 50;

test(`AC-2.13, AC-3.2: ${GAMES} games of random moves all reach an end`, {
  timeout: 170_000,
}, () => {
  const next = random(1);
  const endings = new Set<string>();
  for (let i = 0; i < GAMES; i++) {
    let game = newGame();
    let plies = 0;
    while (!game.ending) {
      const move = game.moves[Math.floor(next() * game.moves.length)];
      const after = move ? play(game, move) : game;
      const wrong = problem(after, game);
      if (wrong) expect.fail(`game ${i}, ${game.fen}: ${wrong}`);
      game = after;
      // The 50 move rule ends every game long before this.
      expect(++plies).toBeLessThan(6000);
    }
    endings.add(game.ending.result === "draw" ? game.ending.reason : "checkmate");
  }
  // 1,000 games are varied enough to reach every kind of ending. 50 are not.
  if (GAMES < 1000) return;
  expect([...endings].sort()).toEqual([
    "checkmate",
    "fifty",
    "material",
    "repetition",
    "stalemate",
  ]);
});
