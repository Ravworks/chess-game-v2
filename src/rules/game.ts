// All the official rules, with chess.js (D-3) as the move generator.
import { Chess } from "chess.js";
import { FILES, type Piece, type Position, type Square } from "./position.ts";

export type Promotion = "q" | "r" | "b" | "n";

export type Move = {
  readonly from: Square;
  readonly to: Square;
  readonly promotion?: Promotion;
  /** Takes a piece, also en passant, where that piece is not on `to`. */
  readonly capture: boolean;
  /** The type of the piece taken. */
  readonly captured?: Piece["type"];
};

export type Ending =
  | { readonly result: "checkmate"; readonly winner: Piece["color"] }
  | {
      readonly result: "draw";
      readonly reason: "stalemate" | "material" | "repetition" | "fifty";
    };

/** A game so far: the position and all that the rules need. Never changed. */
export type Game = {
  readonly position: Position;
  readonly turn: Piece["color"];
  /** The square of the king in check. */
  readonly check: Square | null;
  readonly ending: Ending | null;
  /** For this part only: the position as chess.js reads it. */
  readonly fen: string;
  /** For this part only: the positions since the last capture or pawn move. */
  readonly seen: readonly string[];
  /** For this part only: every legal move, and none once the game is over. */
  readonly moves: readonly Move[];
};

// chess.js' own moves({ verbose: true }) also writes out each move's notation, which
// makes it 50 times slower. These are the functions underneath it. The version of
// chess.js is pinned, and the perft tests fail if they change.
type InternalMove = {
  from: number;
  to: number;
  captured?: Piece["type"];
  promotion?: Promotion;
};
type Internals = {
  _moves(): InternalMove[];
  _makeMove(move: InternalMove): void;
  _undoMove(): unknown;
};
const internals = (chess: Chess) => chess as unknown as Internals;

/** chess.js counts squares in rows of 16, starting at a8. */
const name = (index: number) => `${FILES[index & 7]}${8 - (index >> 4)}` as Square;

function toMove({ from, to, promotion, captured }: InternalMove): Move {
  return {
    from: name(from),
    to: name(to),
    capture: Boolean(captured),
    ...(captured && { captured }),
    ...(promotion && { promotion }),
  };
}

function ending(
  chess: Chess,
  moves: readonly Move[],
  repeated: number,
  quietHalfMoves: number,
): Ending | null {
  // Checkmate comes first: it also counts on the last move before a draw.
  if (moves.length === 0) {
    return chess.inCheck()
      ? { result: "checkmate", winner: chess.turn() === "w" ? "b" : "w" }
      : { result: "draw", reason: "stalemate" };
  }
  if (chess.isInsufficientMaterial()) return { result: "draw", reason: "material" };
  if (repeated >= 3) return { result: "draw", reason: "repetition" };
  if (quietHalfMoves >= 100) return { result: "draw", reason: "fifty" };
  return null;
}

function describe(chess: Chess, before: readonly string[]): Game {
  const fen = chess.fen();
  const fields = fen.split(" ");
  // The same position means: pieces, side to move, castling and en passant. chess.js
  // writes an en passant square only when that capture is really possible.
  const key = fields.slice(0, 4).join(" ");
  const quietHalfMoves = Number(fields[4]);
  const seen = quietHalfMoves === 0 ? [key] : [...before, key];
  const moves = internals(chess)._moves().map(toMove);
  const turn = chess.turn();
  const end = ending(
    chess,
    moves,
    seen.filter((one) => one === key).length,
    quietHalfMoves,
  );
  const position: Partial<Record<Square, Piece>> = {};
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece) position[piece.square] = { color: piece.color, type: piece.type };
    }
  }
  return {
    position,
    turn,
    check: chess.inCheck()
      ? (chess.findPiece({ type: "k", color: turn })[0] ?? null)
      : null,
    ending: end,
    fen,
    seen,
    moves: end ? [] : moves,
  };
}

/** A new game from the start, or from a position written as FEN, which tests use. */
export function newGame(fen?: string): Game {
  return describe(new Chess(fen), []);
}

/** Empty for a wrong colour, an empty square or a finished game. */
export function movesFrom(game: Game, from: Square): readonly Move[] {
  return game.moves.filter((move) => move.from === from);
}

/** Gives the same game back if the move is not legal. */
export function play(
  game: Game,
  { from, to, promotion }: Pick<Move, "from" | "to" | "promotion">,
): Game {
  const matches = (move: Move) =>
    move.from === from && move.to === to && move.promotion === promotion;
  if (!game.moves.some(matches)) return game;
  const chess = new Chess(game.fen);
  const internal = internals(chess)
    ._moves()
    .find((move) => matches(toMove(move)));
  if (!internal) return game;
  internals(chess)._makeMove(internal);
  return describe(chess, game.seen);
}

/** Every legal move, and none once the game is over. */
export function allMoves(game: Game): readonly Move[] {
  return game.moves;
}

/** A legal move as it is written down, such as "Nxe5" or "O-O". */
export function notation(game: Game, { from, to, promotion }: Move): string {
  const chess = new Chess(game.fen);
  return chess.move(promotion ? { from, to, promotion } : { from, to }).san;
}

/**
 * A copy of a game for looking ahead. It is changed by each move and changed back by
 * undo. It is fast because it does not work out endings, which `play` does.
 */
export type Search = {
  /** Every legal move. Empty on checkmate and stalemate only. */
  moves(): readonly Move[];
  /** Plays a move that the last call of `moves` for this position gave. */
  make(move: Move): void;
  undo(): void;
  inCheck(): boolean;
};

export function search(game: Game): Search {
  const chess = new Chess(game.fen);
  const internal = new WeakMap<Move, InternalMove>();
  return {
    moves: () =>
      internals(chess)
        ._moves()
        .map((one) => {
          const move = toMove(one);
          internal.set(move, one);
          return move;
        }),
    make(move) {
      const one = internal.get(move);
      if (!one) throw new Error("this move is not from this search");
      internals(chess)._makeMove(one);
    },
    undo() {
      internals(chess)._undoMove();
    },
    inCheck: () => chess.inCheck(),
  };
}
