// What every bot gives back, and how its best options are picked from its scores.
import type { Move } from "../rules/index.ts";
import { settings } from "../settings.ts";

export type Scored = { readonly move: Move; readonly score: number };

/** The move a bot plays, and its best options, best first. The move is the first one. */
export type Choice = { readonly move: Move; readonly options: readonly Scored[] };

/** The moves in an order left to chance. */
export function shuffled(moves: readonly Move[], random: () => number): Move[] {
  const result = [...moves];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j] as Move, result[i] as Move];
  }
  return result;
}

/**
 * The best options. Equal scores keep the order they came in, so give them shuffled:
 * then chance decides between them.
 */
export function best(scored: readonly Scored[]): Choice {
  // Not "b.score - a.score", which is no number for two equal mate scores.
  const options = [...scored]
    .sort((a, b) => (a.score === b.score ? 0 : a.score > b.score ? -1 : 1))
    .slice(0, settings.options);
  const first = options[0];
  if (!first) throw new Error("there is no move to choose");
  return { move: first.move, options };
}
