import { describe, expect, test } from "vitest";
import { allMoves, newGame, notation } from "../rules/index.ts";
import { type BotName, choose, seeded } from "./index.ts";

const written = async (bot: BotName, fen: string, seed = 1) => {
  const game = newGame(fen);
  const { options } = await choose(bot, game, seeded(seed));
  return options.map((one) => `${notation(game, one.move)} ${one.score}`);
};

describe("Random", () => {
  test("AC-3.4: plays any legal move, each as likely", async () => {
    const game = newGame();
    const random = seeded(1);
    const counts = new Map<string, number>();
    for (let i = 0; i < 4000; i++) {
      const { move } = await choose("random", game, random);
      const name = `${move.from}${move.to}`;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    expect(counts.size).toBe(20);
    // 200 each on average.
    expect(Math.min(...counts.values())).toBeGreaterThan(150);
    expect(Math.max(...counts.values())).toBeLessThan(250);
  });

  test("AC-3.4, AC-3.7: its score is the chance of the move", async () => {
    const game = newGame();
    const { move, options } = await choose("random", game, seeded(1));
    expect(options.map((one) => one.score)).toEqual([0.05, 0.05, 0.05, 0.05, 0.05]);
    expect(options[0]?.move).toBe(move);
    expect(new Set(options.map((one) => one.move)).size).toBe(5);
  });
});

describe("Greedy", () => {
  test("AC-3.5: takes the most valuable piece, and scores what it takes", async () => {
    // The pawn can take the queen or a knight, and the rook can take a pawn.
    const fen = "7k/8/8/2q1n3/3P4/8/p7/R6K w - - 0 1";
    const options = await written("greedy", fen);
    expect(options.slice(0, 3)).toEqual(["dxc5 9", "dxe5 3", "Rxa2 1"]);
    // Two moves that take nothing fill the list.
    expect(options.slice(3)).toEqual([
      expect.stringMatching(/ 0$/),
      expect.stringMatching(/ 0$/),
    ]);
  });

  test("AC-3.5: looks no further than the piece it takes", async () => {
    // Taking the defended pawn loses the queen, and it takes it.
    const fen = "7k/8/2p5/3p4/8/8/8/3Q3K w - - 0 1";
    expect((await written("greedy", fen))[0]).toBe("Qxd5 1");
  });

  test("AC-3.5, AC-3.7: otherwise plays any move, by chance", async () => {
    const game = newGame();
    const played = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const { move, options } = await choose("greedy", game, seeded(seed));
      expect(options.map((one) => one.score)).toEqual([0, 0, 0, 0, 0]);
      expect(options[0]?.move).toBe(move);
      played.add(`${move.from}${move.to}`);
    }
    expect(played.size).toBeGreaterThan(15);
  });

  test("AC-3.7: shows fewer options when there are fewer moves", async () => {
    const fen = "7k/8/8/8/8/8/1r6/K7 w - - 0 1";
    expect(allMoves(newGame(fen))).toHaveLength(1);
    expect(await written("greedy", fen)).toEqual(["Kxb2 5"]);
  });
});

test("AC-3.8: the same game and seed give the same move and scores", async () => {
  for (const bot of ["random", "greedy"] as const) {
    const game = newGame();
    const first = await choose(bot, game, seeded(7));
    expect(await choose(bot, newGame(), seeded(7))).toEqual(first);
  }
});
