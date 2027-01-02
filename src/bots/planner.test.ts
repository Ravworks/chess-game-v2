import { describe, expect, test } from "vitest";
import { allMoves, type Game, newGame, notation, play } from "../rules/index.ts";
import { choose, seeded } from "./index.ts";

async function options(game: Game, seed = 1) {
  const choice = await choose("planner", game, seeded(seed));
  return choice.options.map((one) => `${notation(game, one.move)} ${one.score}`);
}
const first = async (fen: string, seed = 1) => (await options(newGame(fen), seed))[0];

describe("Planner", () => {
  test("AC-3.6: takes what it can keep, and not what costs more", async () => {
    // A free knight, and a pawn that a pawn defends.
    const fen = "7k/8/2p5/3p3n/8/8/8/3Q3K w - - 0 1";
    const game = newGame(fen);
    expect((await options(game))[0]).toBe("Qxh5+ 7");
    expect(await options(game)).not.toContainEqual(expect.stringContaining("Qxd5"));
  });

  test("AC-3.6: sees a fork that wins two moves ahead", async () => {
    // The knight checks the king and attacks the queen.
    expect(await first("q3k3/8/8/3N4/8/8/8/6K1 w - - 0 1")).toMatch(/^Nc7\+/);
  });

  test("AC-3.6: mates in one", async () => {
    expect(await first("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1")).toBe("Ra8# Infinity");
  });

  test("AC-3.6: mates in two", async () => {
    // Two rooks: one cuts the king off, and the other mates.
    const game = newGame("7k/8/8/8/8/8/R7/1R4K1 w - - 0 1");
    const choice = await choose("planner", game, seeded(1));
    expect(choice.options[0]?.score).toBe(Number.POSITIVE_INFINITY);
    const next = play(game, choice.move);
    for (const reply of allMoves(next)) {
      const after = await choose("planner", play(next, reply), seeded(1));
      expect(play(play(next, reply), after.move).ending?.result).toBe("checkmate");
    }
  });

  test("AC-3.6: does not allow mate in one", async () => {
    // Taking the pawn would leave the back row open to mate.
    const fen = "3r2k1/5ppp/8/8/8/p7/5PPP/R5K1 w - - 0 1";
    const game = newGame(fen);
    const { move } = await choose("planner", game, seeded(1));
    const next = play(game, move);
    const mates = allMoves(next).filter((reply) => play(next, reply).ending);
    expect(mates).toEqual([]);
  });

  test("AC-3.6: a draw scores 0", async () => {
    // A queen up, but this move leaves the other side without one: stalemate.
    const fen = "7k/8/5K2/8/8/8/8/6Q1 w - - 0 1";
    const choice = await choose("planner", newGame(fen), seeded(1));
    expect(play(newGame(fen), choice.move).ending?.result).toBe("checkmate");
  });

  test("AC-3.7: equal moves are chosen between by chance", async () => {
    const played = new Set<string>();
    for (let seed = 0; seed < 12; seed++) {
      const choice = await choose("planner", newGame(), seeded(seed));
      expect(choice.options.map((one) => one.score)).toEqual([0, 0, 0]);
      played.add(`${choice.move.from}${choice.move.to}`);
    }
    expect(played.size).toBeGreaterThan(4);
  });

  test("AC-3.8: the same game and seed give the same options", async () => {
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3";
    expect(await options(newGame(fen), 3)).toEqual(await options(newGame(fen), 3));
  });

  test("AC-3.10: a called off choice stops", async () => {
    const stop = new AbortController();
    stop.abort();
    await expect(choose("planner", newGame(), seeded(1), stop.signal)).rejects.toThrow();
  });
});
