import { allMoves, type Game } from "../rules/index.ts";
import type { Choice } from "./choice.ts";
import { plannerBot } from "./planner.ts";
import { greedyBot, randomBot } from "./simple.ts";

export type { Choice, Scored } from "./choice.ts";
export { seeded } from "./random.ts";

export type BotName = "random" | "greedy" | "planner";

/**
 * The bot's move for the side to move, and its best options. The game must not be over.
 * `random` gives numbers from 0 to 1, and `signal` calls the choice off.
 */
export async function choose(
  bot: BotName,
  game: Game,
  random: () => number,
  signal?: AbortSignal,
): Promise<Choice> {
  signal?.throwIfAborted();
  const moves = allMoves(game);
  if (bot === "planner") return plannerBot(game, moves, random, signal);
  return bot === "random" ? randomBot(moves, random) : greedyBot(moves, random);
}
