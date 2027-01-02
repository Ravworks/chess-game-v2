import { describe, expect, test } from "vitest";
import {
  allMoves,
  type Game,
  type Move,
  newGame,
  notation,
  play,
  type Search,
  search,
} from "../rules/index.ts";
import { settings } from "../settings.ts";
import { choose, seeded } from "./index.ts";

const { pieceValues: values } = settings;
const { depth: DEPTH, captures: CAPTURES } = settings.planner;
const gain = (move: Move) =>
  (move.captured ? values[move.captured] : 0) +
  (move.promotion ? values[move.promotion] - values.p : 0);

/** A move's score by a search without any shortcut, to check Planner's against. */
function plain(game: Game, move: Move): number {
  const after = play(game, move);
  if (after.ending) {
    return after.ending.result === "checkmate" ? Number.POSITIVE_INFINITY : 0;
  }
  const points = Object.values(after.position).reduce(
    (sum, one) => sum + (one.color === after.turn ? 1 : -1) * values[one.type],
    0,
  );
  const score = -reply(search(after), points, DEPTH - 1, CAPTURES);
  return Math.abs(score) < 1000 ? score : score * Number.POSITIVE_INFINITY;
}

function reply(
  position: Search,
  points: number,
  depth: number,
  captures: number,
): number {
  if (depth === DEPTH - 2 && position.drawn()) return 0;
  const checked = position.inCheck();
  const quiet = depth <= 0 && !checked;
  if (quiet && captures <= 0) return points;
  const results: number[] = [];
  for (const move of position.moves(quiet)) {
    if (!position.make(move)) continue;
    results.push(
      depth <= 0 && captures <= 0
        ? points
        : -reply(
            position,
            -(points + gain(move)),
            depth - 1,
            depth <= 0 ? captures - 1 : captures,
          ),
    );
    position.undo();
  }
  if (quiet) return Math.max(points, ...results);
  if (results.length === 0) return checked ? -(1000 + Math.max(depth, 0)) : 0;
  return Math.max(...results);
}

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

  test("AC-3.6: a draw by its own move scores 0", async () => {
    // The only move takes the queen, which leaves two bare kings.
    const bare = "7k/8/8/8/8/8/1q6/K7 w - - 0 1";
    expect(await options(newGame(bare))).toEqual(["Kxb2 0"]);
    // Taking the queen with the king wins it, but is stalemate.
    const stale = "5K1k/5q2/6P1/8/8/8/8/8 w - - 0 1";
    expect(await options(newGame(stale))).toContain("Kxf7 0");
  });

  test("AC-3.6: a draw by your reply scores 0", async () => {
    // A pawn and a bishop ahead, but the king takes the pawn, and a bishop cannot mate.
    const bare = await options(newGame("8/8/8/3k4/3P4/8/8/K1B5 w - - 0 1"));
    expect(bare).not.toContainEqual(expect.stringMatching(/^Bf4 [1-9]/));
    // A quiet move now lets the 50 move rule end it, and a pawn move does not.
    const slow = newGame("2kr4/8/R7/6P1/8/5K2/4N3/8 w - - 98 126");
    const { options: shown } = await choose("planner", slow, seeded(1));
    for (const { move, score } of shown) {
      expect(move.from === "g5" || move.capture || score === 0).toBe(true);
    }
    expect(shown[0]?.score).toBeGreaterThan(0);
  });

  test("AC-3.6: sees a mate that starts with a capture that gives check", async () => {
    const mates = "r1b1kbn1/1pB1pp1r/Bn6/6p1/1P2P3/q7/2P5/RN2K3 b q - 0 20";
    expect((await options(newGame(mates)))[0]).toMatch(/ Infinity$/);
    const mated = newGame("8/8/8/1p5k/8/4q3/1p5K/8 w - - 0 1");
    const { move } = await choose("planner", mated, seeded(1));
    expect(move.to).not.toBe("h1");
  });

  // Few pieces, because a search that skips nothing is slow.
  test.each([
    "8/8/8/1p5k/8/4q3/1p5K/8 w - - 0 1",
    "3r2k1/5ppp/8/8/8/p7/5PPP/R5K1 w - - 0 1",
    "6k1/5p2/8/3n4/8/2B5/r4PP1/3R2K1 w - - 0 1",
    "5K1k/5q2/6P1/8/8/8/8/8 w - - 0 1",
    "8/8/8/3k4/3P4/8/8/K1B5 w - - 0 1",
  ])(
    "AC-3.6: scores as a search that skips nothing does, in %s",
    {
      timeout: 60_000,
    },
    async (fen) => {
      const game = newGame(fen);
      const all = allMoves(game)
        .map((move) => ({ move, score: plain(game, move) }))
        .sort((a, b) => b.score - a.score);
      const { options: shown } = await choose("planner", game, seeded(1));
      expect(shown.map((one) => one.score)).toEqual(
        all.slice(0, shown.length).map((one) => one.score),
      );
      for (const { move, score } of shown) {
        expect(all.find((one) => one.move === move)?.score).toBe(score);
      }
    },
  );

  test("AC-3.7: equal moves are chosen between by chance", async () => {
    const played = new Set<string>();
    for (let seed = 0; seed < 12; seed++) {
      const choice = await choose("planner", newGame(), seeded(seed));
      expect(choice.options.map((one) => one.score)).toEqual([0, 0, 0, 0, 0]);
      played.add(`${choice.move.from}${choice.move.to}`);
    }
    expect(played.size).toBeGreaterThan(4);
  });

  test("AC-3.8: the same game and seed give the same options", async () => {
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3";
    expect(await options(newGame(fen), 3)).toEqual(await options(newGame(fen), 3));
  });

  test("AC-3.10: a choice called off while it thinks stops", async () => {
    // Busy enough that it hands control back before it is done.
    const busy = "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";
    const stop = new AbortController();
    const choice = choose("planner", newGame(busy), seeded(1), stop.signal);
    stop.abort();
    await expect(choice).rejects.toThrow("abort");
  });
});
