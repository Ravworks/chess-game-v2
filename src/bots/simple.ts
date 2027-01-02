// The two bots that do not look ahead.
import type { Move } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { best, type Choice, shuffled } from "./choice.ts";

/** Plays any legal move. A move's score is the chance that it is played. */
export function randomBot(moves: readonly Move[], random: () => number): Choice {
  const score = 1 / moves.length;
  return best(shuffled(moves, random).map((move) => ({ move, score })));
}

/** Takes the most valuable piece it can. It looks no further than that. */
export function greedyBot(moves: readonly Move[], random: () => number): Choice {
  return best(
    shuffled(moves, random).map((move) => ({
      move,
      score: move.captured ? settings.pieceValues[move.captured] : 0,
    })),
  );
}
