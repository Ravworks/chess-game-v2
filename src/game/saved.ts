// The last game as text, so that it is still there after the page is closed.
import type { BotName, Choice } from "../bots/index.ts";
import { allMoves, type Game, type Move, newGame, play } from "../rules/index.ts";
import type { Match, Ply, Setup } from "./match.ts";

/** Where the text is kept. Neither of the two may throw. */
export type Store = {
  read(): string | null;
  write(text: string): void;
};

/** The game that is being played, and the last one that ended or was left. */
export type Saved = { readonly current: Match | null; readonly last: Match | null };

const BOTS: readonly BotName[] = ["random", "greedy", "planner"];

/** A move as "e2e4", or "a7a8q" with a promotion. */
const short = ({ from, to, promotion }: Move) => `${from}${to}${promotion ?? ""}`;

// A score is written as text, because JSON has no number for a mate.
const packPly = ({ move, choice }: Ply) => [
  short(move),
  choice?.options.map((one) => [short(one.move), String(one.score)]),
];

const packMatch = (match: Match | null) =>
  match && {
    setup: match.setup,
    you: match.you,
    plies: match.history.map(packPly),
  };

export function pack({ current, last }: Saved): string {
  return JSON.stringify({ current: packMatch(current), last: packMatch(last) });
}

type PackedPly = [string, [string, string][] | null];
type PackedMatch = { setup: Setup; you: Match["you"]; plies: PackedPly[] };

function check(holds: boolean): void {
  if (!holds) throw new Error("this is not a saved game");
}

function unpackPly(before: Game, [text, options]: PackedPly): Ply {
  const moves = allMoves(before);
  const find = (wanted: string) => {
    const found = moves.find((one) => short(one) === wanted);
    check(found !== undefined);
    return found as Move;
  };
  const move = find(text);
  const choice: Choice | null = options && {
    move,
    options: options.map(([one, score]) => {
      check(typeof score === "string" && !Number.isNaN(Number(score)));
      return { move: find(one), score: Number(score) };
    }),
  };
  // A bot plays the best of its options.
  check(!choice || choice.options[0]?.move === move);
  return { move, game: play(before, move), choice };
}

/** Null for anything that is not a saved game. */
function unpackMatch(packed: PackedMatch | null): Match | null {
  if (!packed) return null;
  try {
    const { setup, you, plies } = packed;
    if (setup.kind === "bot") {
      check(BOTS.includes(setup.bot) && ["w", "b", "random"].includes(setup.colour));
      check(you === "w" || you === "b");
      check(setup.colour === "random" || setup.colour === you);
    } else {
      check(setup.kind === "self" || setup.kind === "watch");
      if (setup.kind === "watch") {
        check(BOTS.includes(setup.white) && BOTS.includes(setup.black));
      }
      check(you === null);
    }
    check(plies.length > 0);
    const start = newGame();
    const history: Ply[] = [];
    for (const ply of plies) {
      history.push(unpackPly(history.at(-1)?.game ?? start, ply));
    }
    return { setup, you, start, history, thinking: false, paused: false };
  } catch {
    return null;
  }
}

export function unpack(text: string | null): Saved {
  try {
    const { current, last } = JSON.parse(text ?? "") ?? {};
    return { current: unpackMatch(current), last: unpackMatch(last) };
  } catch {
    return { current: null, last: null };
  }
}
