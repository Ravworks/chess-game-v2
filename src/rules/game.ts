// All the official rules, with chess.js (D-3) as the move generator.
import { Chess } from "chess.js";
import { FILES, type Piece, type Position, RANKS, type Square } from "./position.ts";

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
  piece: Piece["type"];
};
type Internals = {
  _moves(options?: { legal: boolean }): InternalMove[];
  _isKingAttacked(color: Piece["color"]): boolean;
  _makeMove(move: InternalMove): void;
  _undoMove(): unknown;
};
const internals = (chess: Chess) => chess as unknown as Internals;

/** chess.js counts squares in rows of 16, starting at a8. */
const NAMES = Array.from(
  { length: 128 },
  (_, index) => `${FILES[index & 7]}${8 - (index >> 4)}` as Square,
);
const name = (index: number) => NAMES[index] as Square;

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

/**
 * The squares a side guards: where it could take an opposing piece that stood there,
 * also with a pinned piece or in check. Moving there without taking does not count, so a
 * pawn guards only its diagonals. Never a king's square, and none once the game is over.
 */
export function guarded(game: Game, colour: Piece["color"]): ReadonlySet<Square> {
  const found = new Set<Square>();
  if (game.ending) return found;
  const chess = new Chess(game.fen);
  for (const file of FILES) {
    for (const rank of RANKS) {
      const square: Square = `${file}${rank}`;
      const king = game.position[square]?.type === "k";
      if (!king && chess.attackers(square, colour).length > 0) found.add(square);
    }
  }
  return found;
}

/**
 * The squares of the pieces of one side that guard this square, as `guarded` means it.
 */
export function guards(
  game: Game,
  square: Square,
  colour: Piece["color"],
): readonly Square[] {
  if (!guarded(game, colour).has(square)) return [];
  return new Chess(game.fen).attackers(square, colour);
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

/** A move of a search, which also tells what moves: it helps to choose what to try. */
export type SearchMove = Move & { readonly piece: Piece["type"] };

/**
 * A copy of a game for looking ahead. It is changed by each move and changed back by
 * undo. It is fast because it does not work out endings, which `play` does, and only
 * checks that a move is legal when the move is made.
 */
export type Search = {
  /**
   * The moves to try, some of which may leave the own king in check, which `make` tells.
   * With `gaining`, only those that take a piece or turn a pawn into another one.
   */
  moves(gaining?: boolean): readonly SearchMove[];
  /**
   * Plays a move that the last call of `moves` for this position gave. False, and nothing
   * changes, if it is not legal.
   */
  make(move: Move): boolean;
  undo(): void;
  inCheck(): boolean;
  /**
   * Whether the game would end here as a draw by too little material, repetition or the
   * 50 move rule. Checkmate and stalemate show in the moves instead.
   */
  drawn(): boolean;
};

type Board = { _board: (Piece | undefined)[] };

// chess.js also keeps a number for each position, to find repetitions, and working that
// out takes most of its time. A search does not use it, so these replace the parts of
// chess.js that would. The perft tests of the search fail if chess.js changes them.
const FASTER = {
  _pieceKey: () => 0n,
  _epKey: () => 0n,
  _castlingKey: () => 0n,
  _movePiece(this: Board, from: number, to: number) {
    this._board[to] = this._board[from];
    this._board[from] = undefined;
  },
  _set(this: Board, square: number, piece: Piece) {
    this._board[square] = piece;
  },
  _clear(this: Board, square: number) {
    this._board[square] = undefined;
  },
};

/** A move of a search. A class, because a search makes very many of them. */
class Found implements SearchMove {
  readonly from: Square;
  readonly to: Square;
  readonly capture: boolean;
  readonly piece: Piece["type"];
  declare readonly captured?: Piece["type"];
  declare readonly promotion?: Promotion;

  constructor(readonly internal: InternalMove) {
    this.from = name(internal.from);
    this.to = name(internal.to);
    this.capture = Boolean(internal.captured);
    this.piece = internal.piece;
    if (internal.captured) this.captured = internal.captured;
    if (internal.promotion) this.promotion = internal.promotion;
  }
}

export function search(game: Game): Search {
  const chess = new Chess(game.fen);
  Object.assign(chess, FASTER);
  const inner = internals(chess);
  /** How many moves have been made and not undone. */
  let made = 0;
  return {
    moves(gaining) {
      const found: Found[] = [];
      for (const internal of inner._moves({ legal: false })) {
        if (gaining && !internal.captured && !internal.promotion) continue;
        found.push(new Found(internal));
      }
      return found;
    },
    make(move) {
      const us = chess.turn();
      inner._makeMove((move as Found).internal);
      if (!inner._isKingAttacked(us)) {
        made++;
        return true;
      }
      inner._undoMove();
      return false;
    },
    undo() {
      made--;
      inner._undoMove();
    },
    inCheck: () => chess.inCheck(),
    drawn() {
      const fields = chess.fen().split(" ");
      const here = fields.slice(0, 4).join(" ");
      const draw =
        chess.isInsufficientMaterial() ||
        Number(fields[4]) >= 100 ||
        // Without a move made, the game's positions already count this one.
        game.seen.filter((one) => one === here).length >= (made ? 2 : 3);
      // Checkmate comes first: it also counts on the last move before a draw.
      return draw && !(chess.inCheck() && chess.moves().length === 0);
    },
  };
}
