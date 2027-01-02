import { describe, expect, test, vi } from "vitest";
import { choose } from "../bots/index.ts";
import { allMoves, type Move, newGame } from "../rules/index.ts";
import { type Change, createMatch, type Opponent, seeded } from "./index.ts";

const e4: Move = { from: "e2", to: "e4", capture: false };
const e5: Move = { from: "e7", to: "e5", capture: false };

function started(opponent: Opponent, chooser = choose, seed = 1) {
  const changes: Change[] = [];
  const match = createMatch({
    opponent,
    random: seeded(seed),
    pauseMs: 0,
    changed: (_, change) => changes.push(change),
    chooser,
  });
  return { match, changes };
}

const answered = (match: { state: { thinking: boolean } }) =>
  vi.waitFor(() => expect(match.state.thinking).toBe(false));

describe("one game", () => {
  test("AC-3.3: a bot answers each of your moves, and you play white", async () => {
    const { match, changes } = started("random");
    match.play(e4);
    await answered(match);
    expect(changes).toEqual(["player", "thinking", "bot"]);
    expect(match.state.game.turn).toBe("w");
    expect(match.state.last).toBe(match.state.choice?.move);
    expect(match.state.choice?.from.turn).toBe("b");
  });

  test("AC-3.3: against yourself you move both sides", () => {
    const { match, changes } = started("self");
    match.play(e4);
    match.play(e5);
    expect(changes).toEqual(["player", "player"]);
    expect(match.state.game.turn).toBe("w");
  });

  test("AC-3.10: you cannot move for the bot", async () => {
    const { match } = started("random");
    match.play(e4);
    const waiting = match.state.game;
    match.play(e5);
    expect(match.state.game).toBe(waiting);
    await answered(match);
  });

  test("AC-3.10: a new game calls off the bot's move", async () => {
    let release = () => {};
    const held = new Promise<void>((done) => {
      release = done;
    });
    const slow: typeof choose = async (...input) => {
      await held;
      // Answers even though it was called off, as a careless bot might.
      return choose(input[0], input[1], input[2]);
    };
    const { match, changes } = started("random", slow);
    match.play(e4);
    match.start("greedy");
    release();
    await new Promise((done) => setTimeout(done, 20));
    expect(match.state.game.position).toEqual(newGame().position);
    expect(match.state.thinking).toBe(false);
    expect(match.state.choice).toBeNull();
    expect(changes).toEqual(["player", "thinking", "new"]);
  });

  test("AC-3.8: the same opponent and seed give the same game", async () => {
    const run = async () => {
      const { match } = started("greedy", choose, 5);
      for (let i = 0; i < 4; i++) {
        match.play(allMoves(match.state.game)[0] as Move);
        await answered(match);
      }
      return match.state.game.fen;
    };
    expect(await run()).toBe(await run());
  });
});
