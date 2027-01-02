import { describe, expect, test, vi } from "vitest";
import { choose } from "../bots/index.ts";
import { allMoves, type Move, type Square } from "../rules/index.ts";
import { createMatch, gameOf, type Setup, type Store, seeded } from "./index.ts";

const self: Setup = { kind: "self" };
const greedy: Setup = { kind: "bot", bot: "greedy", colour: "b" };

function memory(text: string | null = null) {
  const store: Store & { text: string | null } = {
    text,
    read: () => store.text,
    write: (next) => {
      store.text = next;
    },
  };
  return store;
}

/** A page that was opened, with this storage. */
const open = (store: Store, setup: Setup = self, chooser?: typeof choose) =>
  createMatch({
    ...(chooser && { chooser }),
    setup,
    random: seeded(1),
    pauseMs: 0,
    paceMs: 0,
    changed: () => {},
    store,
  });

type Running = ReturnType<typeof open>;

function playAll(match: Running, moves: string): void {
  for (const text of moves.split(" ")) {
    const move = allMoves(gameOf(match.state)).find(
      (one) =>
        one.from === (text.slice(0, 2) as Square) &&
        one.to === text.slice(2, 4) &&
        (one.promotion ?? "") === text.slice(4),
    ) as Move;
    match.play(move);
  }
}

const MATE = "f2f3 e7e5 g2g4 d8h4";
const moves = (match: Running) =>
  match.lastGame()?.history.map((ply) => `${ply.move.from}${ply.move.to}`);

describe("the last game", () => {
  test("AC-5.7: there is none until a game ends or is left", () => {
    const match = open(memory());
    expect(match.lastGame()).toBeNull();
    match.start();
    playAll(match, "e2e4");
    expect(match.lastGame()).toBeNull();
    match.start();
    expect(moves(match)).toEqual(["e2e4"]);
  });

  test("AC-5.7: a new game without a move does not replace it", () => {
    const match = open(memory());
    playAll(match, "e2e4");
    match.start();
    match.start();
    playAll(match, "d2d4");
    match.undo();
    match.start();
    expect(moves(match)).toEqual(["e2e4"]);
  });

  test("AC-5.7: a game that has ended counts at once, also after Undo", () => {
    const match = open(memory());
    playAll(match, MATE);
    expect(moves(match)).toHaveLength(4);
    match.undo();
    expect(moves(match)).toHaveLength(4);
    match.start();
    expect(moves(match)).toHaveLength(3);
  });

  test("AC-5.11: it is there after the page is opened again", () => {
    const store = memory();
    const first = open(store);
    playAll(first, MATE);
    first.start();
    const second = open(store);
    expect(moves(second)).toEqual(moves(first));
    expect(second.lastGame()?.setup).toEqual(self);
    // The page starts a new game, and opening it once more changes nothing.
    expect(second.state.history).toEqual([]);
    expect(moves(open(store))).toEqual(moves(first));
  });

  test("AC-5.11: a game closed in the middle is the last one", () => {
    const store = memory();
    const first = open(store);
    playAll(first, MATE);
    first.start();
    playAll(first, "d2d4 d7d5");
    expect(moves(open(store))).toEqual(["d2d4", "d7d5"]);
  });

  test("AC-5.11: promotions, your colour and the bot's options come back", async () => {
    const store = memory();
    const first = open(store);
    playAll(first, "a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 h7h6 b7a8n");
    first.start(greedy);
    await vi.waitFor(() => expect(first.state.history).toHaveLength(1));
    // Left for a game of your own, which has no moves yet.
    const left = first.state;
    first.start(self);
    const back = open(store).lastGame();
    expect(back).toEqual({ ...left, thinking: false });
    const ply = back?.history[0];
    expect(ply?.choice?.options[0]?.move).toBe(ply?.move);
  });

  test("AC-5.11: a promoted piece comes back", () => {
    const store = memory();
    const first = open(store);
    playAll(first, "a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 h7h6 b7a8n");
    expect(gameOf(open(store).lastGame() as never).position.a8?.type).toBe("n");
  });

  test("AC-5.11: a bot's moves are kept as they come, and after Undo", async () => {
    const store = memory();
    const first = open(store, { kind: "bot", bot: "random", colour: "w" });
    playAll(first, "e2e4");
    await vi.waitFor(() => expect(first.state.history).toHaveLength(2));
    expect(moves(open(store))).toHaveLength(2);
    playAll(first, "d2d4");
    await vi.waitFor(() => expect(first.state.history).toHaveLength(4));
    first.undo();
    expect(moves(open(store))).toHaveLength(2);
  });

  test("AC-5.11: two bots, Planner among them, and every kind of score", async () => {
    // Mates and parts of a point, which a game on its own would hardly reach.
    const scores = [Number.POSITIVE_INFINITY, 0.05, -1.5, Number.NEGATIVE_INFINITY];
    const scored: typeof choose = async (_, game, random) => {
      const { move } = await choose("random", game, random);
      const others = allMoves(game).filter((one) => one.to !== move.to);
      const options = [move, ...others.slice(0, 3)].map((one, i) => ({
        move: one,
        score: scores[i] as number,
      }));
      return { move, options };
    };
    const store = memory();
    const watch: Setup = { kind: "watch", white: "planner", black: "greedy" };
    const first = open(store, watch, scored);
    first.start();
    await vi.waitFor(() => expect(first.state.history.length).toBeGreaterThan(1));
    first.pause();
    const back = open(store).lastGame();
    expect(back?.setup).toEqual(watch);
    expect(back?.history).toEqual(first.state.history);
    expect(back?.history[0]?.choice?.options.map((one) => one.score)).toEqual(scores);
  });

  test("AC-5.11: spoilt storage gives no last game, and play goes on", () => {
    const bad = [
      "nonsense",
      "null",
      "{}",
      '{"last":{"setup":{"kind":"self"},"you":null,"plies":[["e2e5",null]]}}',
      '{"last":{"setup":{"kind":"bot","bot":"x","colour":"w"},"you":"w","plies":[["e2e4",null]]}}',
      '{"last":{"setup":{"kind":"self"},"you":null,"plies":5}}',
      '{"last":{"setup":{"kind":"self"},"you":null,"plies":[["e2e4",[]]]}}',
      '{"last":{"setup":{"kind":"self"},"you":null,"plies":[["e2e4",[["d2d4","1"]]]]}}',
      '{"last":{"setup":{"kind":"self"},"you":null,"plies":[["e2e4",[["e2e4",null]]]]}}',
      '{"last":{"setup":{"kind":"bot","bot":"random","colour":"w"},"you":"b","plies":[["e2e4",null]]}}',
    ];
    for (const text of bad) {
      const match = open(memory(text));
      expect(match.lastGame(), text).toBeNull();
      playAll(match, "e2e4");
      expect(match.state.history).toHaveLength(1);
    }
  });
});
