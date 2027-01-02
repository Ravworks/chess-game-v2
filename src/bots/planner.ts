// Looks at its move, your reply and its next move, then follows captures until the
// exchange is over. It counts only the pieces on both sides.
import {
  type Game,
  type Move,
  play,
  type Search,
  type SearchMove,
  search,
} from "../rules/index.ts";
import { settings } from "../settings.ts";
import { best, type Choice, type Scored, shuffled } from "./choice.ts";

const values = settings.pieceValues;
// More than all the pieces together. A mate that comes sooner counts for more, or a bot
// could put it off for ever.
const MATE = 1000;
const NEVER = 2 * MATE;

/** What a move wins at once: the piece it takes, and what a pawn turns into. */
const gain = (move: Move) =>
  (move.captured ? values[move.captured] : 0) +
  (move.promotion ? values[move.promotion] - values.p : 0);

/** Taking the most with the least is tried first, which lets the search skip more. */
const promise = (move: SearchMove) => {
  const wins = gain(move);
  return wins > 0 ? 10 * wins - values[move.piece] + 10 : 0;
};
const ordered = <T extends SearchMove>(moves: readonly T[]) => {
  // Most moves take nothing, and keep their order after those that do.
  const taking: T[] = [];
  const rest: T[] = [];
  for (const move of moves) (gain(move) > 0 ? taking : rest).push(move);
  taking.sort((a, b) => promise(b) - promise(a));
  return taking.length ? taking.concat(rest) : rest;
};

/**
 * The points the side to move ends up ahead by, from `points` now, if both play well.
 * A result outside `low` to `high` only says on which side of them it is.
 */
function value(
  position: Search,
  points: number,
  depth: number,
  captures: number,
  low: number,
  high: number,
): number {
  // A draw by your reply counts. Later ones are not looked for, to keep it fast.
  if (depth === settings.planner.depth - 2 && position.drawn()) return 0;
  const checked = position.inCheck();
  // Out of check at the end of the looking ahead, you need not take anything. In check
  // you must answer it, whatever it is.
  const quiet = depth <= 0 && !checked;
  let result = -NEVER;
  if (quiet) {
    result = points;
    if (captures <= 0 || result >= high) return result;
  }
  let legal = 0;
  for (const move of ordered(position.moves(quiet))) {
    const floor = Math.max(low, result);
    if (!position.make(move)) continue;
    legal++;
    // A capture that cannot help, even if what it takes is kept. One that gives check is
    // looked at anyway, because the answer to it may cost more.
    if (quiet && points + gain(move) <= floor && !position.inCheck()) {
      position.undo();
      continue;
    }
    // Only whether there is a legal move matters, not where it leads.
    if (depth <= 0 && captures <= 0) {
      position.undo();
      return points;
    }
    const after = -value(
      position,
      -(points + gain(move)),
      depth - 1,
      depth <= 0 ? captures - 1 : captures,
      -high,
      -floor,
    );
    position.undo();
    if (after > result) result = after;
    if (result >= high) break;
  }
  // No way out of check is mate, and no move without check is a draw.
  // The more depth is left, the sooner this mate comes.
  if (legal === 0 && !quiet) return checked ? -(MATE + Math.max(depth, 0)) : 0;
  return result;
}

/** How far ahead the side to move is, in points. */
function material({ position, turn }: Game): number {
  return Object.values(position).reduce(
    (sum, piece) =>
      sum + (piece.color === turn ? values[piece.type] : -values[piece.type]),
    0,
  );
}

/** Lets the browser draw and react, without the delay of a timer. */
const breathe = () =>
  new Promise<void>((done) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      done();
    };
    channel.port2.postMessage(null);
  });

/** A move's score is the points the bot expects to be ahead by, or mate. */
export async function plannerBot(
  game: Game,
  moves: readonly Move[],
  random: () => number,
  signal?: AbortSignal,
): Promise<Choice> {
  const { depth, captures } = settings.planner;
  const position = search(game);
  const start = material(game);
  // The search's own moves, found again by their squares.
  const own = new Map(position.moves().map((move) => [key(move), move]));
  // The order decides between equal moves, so it is left to chance, and the order of
  // looking is another one.
  const drawn = shuffled(moves, random);
  const byKey = new Map(drawn.map((move) => [key(move), move]));
  const scores = new Map<Move, number>();
  /** The best scores so far, as many as are shown. */
  const top: number[] = [];
  let slice = Date.now();
  // The same moves as the search's, which also tell what moves.
  const inOrder = ordered(drawn.map((move) => own.get(key(move)) as SearchMove));
  for (const found of inOrder) {
    const move = byKey.get(key(found)) as Move;
    if (Date.now() - slice >= settings.planner.sliceMs) {
      await breathe();
      slice = Date.now();
    }
    signal?.throwIfAborted();
    const after = play(game, move);
    let score: number;
    if (after.ending) {
      score = after.ending.result === "checkmate" ? MATE + depth : 0;
    } else {
      // Only moves as good as the worst shown one need an exact score.
      const floor = top.length < settings.options ? -NEVER : (top.at(-1) as number) - 1;
      position.make(found);
      score = -value(
        position,
        -(start + gain(move)),
        depth - 1,
        captures,
        -NEVER,
        -floor,
      );
      position.undo();
    }
    scores.set(move, score);
    top.push(score);
    top.sort((a, b) => b - a);
    top.length = Math.min(top.length, settings.options);
  }
  const scored: Scored[] = drawn.map((move) => ({
    move,
    score: scores.get(move) as number,
  }));
  const { options } = best(scored);
  // Shown as "mate", however far away it is.
  const shown = options.map(({ move, score }) => ({
    move,
    score: Math.abs(score) < MATE ? score : score * Number.POSITIVE_INFINITY,
  }));
  return { move: (shown[0] as Scored).move, options: shown };
}

const key = ({ from, to, promotion }: Move) => `${from}${to}${promotion ?? ""}`;
