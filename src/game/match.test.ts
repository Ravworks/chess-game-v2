import { describe, expect, test, vi } from "vitest";
import { choose } from "../bots/index.ts";
import { allMoves, type Move, newGame } from "../rules/index.ts";
import {
  type Change,
  createMatch,
  gameOf,
  lastChoice,
  lastMove,
  type Setup,
  seeded,
} from "./index.ts";

const e4: Move = { from: "e2", to: "e4", capture: false };
const e5: Move = { from: "e7", to: "e5", capture: false };
const self: Setup = { kind: "self" };
const random: Setup = { kind: "bot", bot: "random", colour: "w" };
const greedy: Setup = { kind: "bot", bot: "greedy", colour: "w" };
const black: Setup = { kind: "bot", bot: "random", colour: "b" };
const watch: Setup = { kind: "watch", white: "random", black: "greedy" };

function started(setup: Setup, chooser = choose, seed = 1) {
  const changes: Change[] = [];
  const match = createMatch({
    setup,
    random: seeded(seed),
    pauseMs: 0,
    paceMs: 0,
    changed: (_, change) => changes.push(change),
    chooser,
  });
  return { match, changes };
}

type Running = ReturnType<typeof started>["match"];

const answered = (match: Running) =>
  vi.waitFor(() => expect(match.state.thinking).toBe(false));

const moves = (match: Running) => match.state.history.length;
const now = (match: Running) => gameOf(match.state);
const first = (match: Running) => allMoves(now(match))[0] as Move;

/** A bot that does not answer until released, and then even if it was called off. */
function held() {
  let release = () => {};
  const wait = new Promise<void>((done) => {
    release = done;
  });
  const chooser: typeof choose = async (bot, game, random) => {
    await wait;
    return choose(bot, game, random);
  };
  return { chooser, release };
}

const settle = () => new Promise((done) => setTimeout(done, 20));

describe("one game", () => {
  test("AC-3.3: a bot answers each of your moves, and you play white", async () => {
    const { match, changes } = started(random);
    match.play(e4);
    await answered(match);
    expect(changes).toEqual(["player", "thinking", "bot"]);
    expect(now(match).turn).toBe("w");
    expect(lastMove(match.state)).toBe(lastChoice(match.state)?.move);
    expect(lastChoice(match.state)?.from.turn).toBe("b");
  });

  test("AC-3.3: against yourself you move both sides", () => {
    const { match, changes } = started(self);
    match.play(e4);
    match.play(e5);
    expect(changes).toEqual(["player", "player"]);
    expect(now(match).turn).toBe("w");
  });

  test("AC-3.10: you cannot move for the bot", async () => {
    const { match } = started(random);
    match.play(e4);
    const waiting = now(match);
    match.play(e5);
    expect(now(match)).toBe(waiting);
    await answered(match);
  });

  test("AC-3.10: a new game calls off the bot's move", async () => {
    const slow = held();
    const { match, changes } = started(random, slow.chooser);
    match.play(e4);
    match.start(greedy);
    slow.release();
    await settle();
    expect(now(match).position).toEqual(newGame().position);
    expect(match.state.thinking).toBe(false);
    expect(lastChoice(match.state)).toBeNull();
    expect(changes).toEqual(["player", "thinking", "new"]);
  });

  test("AC-4.3: as black, the bot moves first", async () => {
    const { match } = started(black);
    match.start();
    await answered(match);
    expect(match.state.you).toBe("b");
    expect(moves(match)).toBe(1);
    expect(now(match).turn).toBe("b");
  });

  test("AC-4.4: restart keeps the setup and draws a random colour again", () => {
    const setup: Setup = { kind: "bot", bot: "random", colour: "random" };
    const { match } = started(setup);
    const drawn = new Set<string | null>();
    for (let i = 0; i < 20; i++) {
      match.start();
      expect(match.state.setup).toBe(setup);
      expect(moves(match)).toBe(0);
      drawn.add(match.state.you);
    }
    expect([...drawn].sort()).toEqual(["b", "w"]);
  });

  test("AC-4.6: undo takes back your move and the bot's answer", async () => {
    const { match } = started(greedy);
    expect(match.canUndo()).toBe(false);
    match.play(e4);
    await answered(match);
    const before = { ...match.state };
    match.play(first(match));
    await answered(match);
    match.undo();
    expect(match.state.history).toEqual(before.history);
    expect(match.yourTurn()).toBe(true);
    match.undo();
    expect(moves(match)).toBe(0);
    expect(match.canUndo()).toBe(false);
  });

  test("AC-4.6: while the bot thinks, undo takes back only your move", async () => {
    const slow = held();
    const { match } = started(random, slow.chooser);
    match.play(e4);
    match.undo();
    slow.release();
    await settle();
    expect(moves(match)).toBe(0);
    expect(match.state.thinking).toBe(false);
    expect(match.yourTurn()).toBe(true);
  });

  test("AC-4.6: when your move ended the game, undo takes back only that", async () => {
    // The bot answers with fool's mate's first half, so that you can mate it.
    const script = ["f7f6", "g7g5"];
    const chooser: typeof choose = async (_, game) => {
      const text = script.shift();
      const move = allMoves(game).find((m) => `${m.from}${m.to}` === text) as Move;
      return { move, options: [{ move, score: 1 }] };
    };
    const { match } = started(random, chooser);
    for (const [from, to] of [
      ["e2", "e4"],
      ["d2", "d4"],
    ] as const) {
      match.play({ from, to, capture: false });
      await answered(match);
    }
    match.play({ from: "d1", to: "h5", capture: false });
    expect(now(match).ending?.result).toBe("checkmate");
    match.undo();
    expect(moves(match)).toBe(4);
    expect(match.yourTurn()).toBe(true);
  });

  test("AC-4.6: as black, the bot's first move cannot be taken back", async () => {
    const { match } = started(black);
    match.start();
    expect(match.canUndo()).toBe(false);
    await answered(match);
    expect(match.canUndo()).toBe(false);
    match.play(first(match));
    await answered(match);
    match.undo();
    expect(moves(match)).toBe(1);
    expect(match.yourTurn()).toBe(true);
  });

  test("AC-4.6: undo also takes back the count of repeated positions", () => {
    const { match } = started(self);
    const shuffle = ["g1f3", "g8f6", "f3g1", "f6g8"];
    const playText = (text: string) =>
      match.play(allMoves(now(match)).find((m) => `${m.from}${m.to}` === text) as Move);
    for (const text of [...shuffle, ...shuffle]) playText(text);
    expect(now(match).ending).toEqual({ result: "draw", reason: "repetition" });
    match.undo();
    expect(now(match).ending).toBeNull();
    playText("f6g8");
    expect(now(match).ending).toEqual({ result: "draw", reason: "repetition" });
  });

  test("AC-4.7: two bots play on by themselves, and undo pauses them", async () => {
    const { match } = started(watch);
    match.start();
    await vi.waitFor(() => expect(moves(match)).toBeGreaterThan(5));
    expect(match.yourTurn()).toBe(false);
    match.undo();
    const left = moves(match);
    await settle();
    expect(moves(match)).toBe(left);
    expect(match.state.paused).toBe(true);
    match.resume();
    await vi.waitFor(() => expect(moves(match)).toBeGreaterThan(left));
    match.start(self);
    await settle();
    expect(moves(match)).toBe(0);
  });

  test("AC-4.2: while paused, a bot waits and nothing can be moved", async () => {
    const { match } = started(self);
    match.pause();
    match.play(e4);
    expect(moves(match)).toBe(0);
    match.resume();
    match.start(random);
    match.play(e4);
    match.pause();
    await settle();
    expect(moves(match)).toBe(1);
    match.resume();
    await answered(match);
    expect(moves(match)).toBe(2);
  });

  test("AC-4.8: the same seed and actions give the same game, pauses or not", async () => {
    const run = async (pausing: boolean) => {
      const { match } = started(greedy, choose, 5);
      for (let i = 0; i < 4; i++) {
        match.play(first(match));
        if (pausing) {
          match.pause();
          match.resume();
        }
        await answered(match);
      }
      return now(match).fen;
    };
    expect(await run(false)).toBe(await run(false));
    expect(await run(true)).toBe(await run(false));
  });
});
