export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
export const RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;

export type Square = `${(typeof FILES)[number]}${(typeof RANKS)[number]}`;

export type Piece = {
  readonly color: "w" | "b";
  readonly type: "p" | "n" | "b" | "r" | "q" | "k";
};

/** Which piece is on which square. It is never changed, only replaced. */
export type Position = Readonly<Partial<Record<Square, Piece>>>;

const BACK_RANK = ["r", "n", "b", "q", "k", "b", "n", "r"] as const;

export function startPosition(): Position {
  const position: Partial<Record<Square, Piece>> = {};
  FILES.forEach((file, index) => {
    const type = BACK_RANK[index] as Piece["type"];
    position[`${file}1`] = { color: "w", type };
    position[`${file}2`] = { color: "w", type: "p" };
    position[`${file}7`] = { color: "b", type: "p" };
    position[`${file}8`] = { color: "b", type };
  });
  return position;
}

/**
 * Puts the piece on `from` onto `to`, replacing whatever is there. Gives the same
 * position back if `from` is empty or equal to `to`. Milestone 2 adds the rules here.
 */
export function movePiece(position: Position, from: Square, to: Square): Position {
  const piece = position[from];
  if (!piece || from === to) return position;
  const next: Partial<Record<Square, Piece>> = { ...position, [to]: piece };
  delete next[from];
  return next;
}
