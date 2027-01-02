import type { Ending, Game, Piece } from "../rules/index.ts";

const NAMES: Record<Piece["color"], string> = { w: "White", b: "Black" };

const DRAWS: Record<Extract<Ending, { result: "draw" }>["reason"], string> = {
  stalemate: "Draw by stalemate",
  material: "Draw: too little material to checkmate",
  repetition: "Draw: same position three times",
  fifty: "Draw: 50 moves without a capture or pawn move",
};

/** What the screen says about a game: whose turn it is, or how it ended. */
export function statusText({ turn, check, ending }: Game): string {
  if (ending?.result === "checkmate") return `Checkmate. ${NAMES[ending.winner]} wins`;
  if (ending) return DRAWS[ending.reason];
  return `${check ? "Check. " : ""}${NAMES[turn]} to move`;
}
