// Whole games between the bots, without a screen.
import { expect, test } from "vitest";
import { newGame, play } from "../rules/index.ts";
import { type BotName, choose, seeded } from "./index.ts";

test.each<[BotName, BotName]>([
  ["random", "random"],
  ["random", "greedy"],
  ["random", "planner"],
  ["greedy", "greedy"],
  ["greedy", "planner"],
  ["planner", "planner"],
])(
  "AC-3.11: %s and %s play a whole game with only legal moves",
  {
    timeout: 120_000,
  },
  async (white, black) => {
    const random = seeded(1);
    let game = newGame();
    let plies = 0;
    while (!game.ending) {
      const { move, options } = await choose(
        game.turn === "w" ? white : black,
        game,
        random,
      );
      for (const option of options) {
        expect(play(game, option.move), game.fen).not.toBe(game);
      }
      game = play(game, move);
      // The 50 move rule ends every game long before this.
      expect(++plies).toBeLessThan(6000);
    }
    process.stdout.write(`${white} ${black}: ${plies} ${JSON.stringify(game.ending)}\n`);
  },
);
