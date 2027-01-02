import type { BotName } from "../bots/index.ts";
import type { Ending, Game, Piece } from "../rules/index.ts";

export const NAMES: Record<Piece["color"], string> = { w: "White", b: "Black" };

const DRAWS: Record<Extract<Ending, { result: "draw" }>["reason"], string> = {
  stalemate: "Draw by stalemate",
  material: "Draw: too little material to checkmate",
  repetition: "Draw: same position three times",
  fifty: "Draw: 50 moves without a capture or pawn move",
};

/** A bot, or "self": you move both sides. */
export type Opponent = BotName | "self";

export const OPPONENTS: Record<Opponent, string> = {
  random: "Random",
  greedy: "Greedy",
  planner: "Planner",
  self: "Yourself",
};

/** What a bot's scores mean. */
export const SCORES: Record<Exclude<Opponent, "self">, string> = {
  random: "chance of each move",
  greedy: "points it takes",
  planner: "points it expects to be ahead",
};

/** What the screen says about a game: whose turn it is, or how it ended. */
export function statusText(
  { turn, check, ending }: Game,
  thinking?: Opponent,
  paused = false,
): string {
  if (ending?.result === "checkmate") return `Checkmate. ${NAMES[ending.winner]} wins`;
  if (ending) return DRAWS[ending.reason];
  if (paused) return `Paused. ${NAMES[turn]} to move`;
  const next = thinking
    ? `${OPPONENTS[thinking]} is thinking…`
    : `${NAMES[turn]} to move`;
  return `${check ? "Check. " : ""}${next}`;
}

export function scoreText(bot: Exclude<Opponent, "self">, score: number): string {
  if (bot === "random") return `${Math.round(score * 100)}%`;
  if (!Number.isFinite(score)) return score > 0 ? "mate" : "mated";
  return score > 0 ? `+${score}` : `${score}`;
}
