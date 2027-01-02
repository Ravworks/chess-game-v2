// Shows the game and passes on what the player does. It never decides what is
// allowed: that is src/rules.
import type { Colour } from "../game/index.ts";
import {
  type Game,
  guarded,
  guards,
  type Move,
  movesFrom,
  newGame,
  type Piece,
  type Promotion,
  type Square,
} from "../rules/index.ts";
import { settings } from "../settings.ts";
import { createArrows } from "./arrows.ts";
import { highlight } from "./highlights.ts";
import { PIECE_DRAWINGS } from "./pieces.ts";
import { svgElement } from "./svg.ts";

const FILES = "abcdefgh";

/** A press that has not been released yet. */
type Press = {
  pointerId: number;
  square: Square;
  x: number;
  y: number;
  dragging: boolean;
};

/** The left top corner of a square on a board of 8 by 8, with `bottom` at the bottom. */
function cornerFrom(square: Square, bottom: Colour): { x: number; y: number } {
  const x = FILES.indexOf(square.charAt(0));
  const y = 8 - Number(square.charAt(1));
  return bottom === "w" ? { x, y } : { x: 7 - x, y: 7 - y };
}

const translate = (x: number, y: number) => `translate(${x}px, ${y}px)`;

/** The same, grown by this much around its middle. */
const raised = (x: number, y: number, scale: number) =>
  `${translate(x, y)} translate(0.5px, 0.5px) scale(${scale}) translate(-0.5px, -0.5px)`;

export type Movement = keyof typeof settings.movements;

/**
 * The names of the columns along the bottom and of the rows along the left, as used to
 * write down moves. They sit in a corner of the edge squares, under the pieces.
 */
function drawCoordinates(group: SVGGElement, bottom: Colour): void {
  const { color, size, inset } = settings.coordinates;
  group.setAttribute("fill", color);
  group.setAttribute("font-size", `${size}`);
  group.replaceChildren();
  const label = (name: string, attributes: Record<string, string>) => {
    const text = svgElement("text", attributes);
    text.textContent = name;
    group.append(text);
  };
  [...FILES].forEach((file) => {
    const column = cornerFrom(`${file}1` as Square, bottom).x;
    label(file, {
      x: `${column + 1 - inset}`,
      y: `${8 - inset}`,
      "text-anchor": "end",
    });
  });
  for (let rank = 1; rank <= 8; rank++) {
    const row = cornerFrom(`a${rank}` as Square, bottom).y;
    label(`${rank}`, { x: `${inset}`, y: `${row + inset}`, dy: "0.75em" });
  }
}

const PROMOTIONS: readonly Promotion[] = ["q", "r", "b", "n"];

/**
 * The board on the screen. It passes the player's moves on to `moved`, and shows what
 * `show` is given. `yourTurn` says whether the player may move now.
 */
export function createBoard(
  moved: (move: Move) => void,
  yourTurn: () => boolean,
): {
  element: SVGSVGElement;
  /** `slide` is false when the piece should not be seen to move, as after an undo. */
  show(game: Game, last: Move | null, slide?: boolean): void;
  /** Writes a number on each of these squares. */
  number(numbers: ReadonlyMap<Square, string>): void;
  /** Highlights the squares each side guards, or not. */
  highlight(on: boolean): void;
  /** How pieces move from now on. */
  move(movement: Movement): void;
  /** Shows how they move: the last move again, or a knight out and back. */
  preview(): void;
  /** While on, dragging with a finger or the left button draws arrows. */
  drawArrows(on: boolean): void;
  /** Forgets what the player was doing, and puts this colour at the bottom. */
  reset(bottom: Colour): void;
} {
  const { colors } = settings;
  let game: Game = newGame();
  let bottom: Colour = "w";
  const corner = (square: Square) => cornerFrom(square, bottom);
  /** The squares of the last move: where the piece came from and where it went. */
  let last: readonly Square[] = [];
  let movement: (typeof settings.movements)[Movement] = settings.movements.quick;
  /** The piece that is held up, if the movement lifts pieces. */
  let lifted: { piece: SVGUseElement; square: Square } | null = null;
  let lastShown: Move | null = null;
  /** Whether the move being passed on was dragged, so its piece is there already. */
  let draggedThere = false;
  let chosen: Square | null = null;
  let highlighting = false;
  let press: Press | null = null;
  /** Whether a drag draws an arrow, with a finger or the left button too. */
  let arrowsOn = false;
  /** An arrow that is being drawn. `dragged` once it has left its square. */
  let drawing: { pointerId: number; from: Square; dragged: boolean } | null = null;
  /** A pawn's move that waits for the player to choose what it becomes. */
  let promoting: { from: Square; to: Square; dragged: boolean } | null = null;

  const board = svgElement("svg", {
    viewBox: "0 0 8 8",
    role: "img",
    "aria-label": "Chess board",
    class: "board",
  });
  const definitions = svgElement("defs", {});
  for (const [piece, drawing] of Object.entries(PIECE_DRAWINGS)) {
    const symbol = svgElement("symbol", { id: `piece-${piece}`, viewBox: "0 0 40 40" });
    symbol.innerHTML = drawing;
    definitions.append(symbol);
  }
  const squares = svgElement("g", {});
  const shadows = svgElement("g", { class: "shadows", "aria-hidden": "true" });
  const pieces = svgElement("g", {});
  const highlights = svgElement("g", { class: "highlights" });
  const coordinates = svgElement("g", {
    class: "coordinates",
    "aria-hidden": "true",
  });
  const marks = svgElement("g", { class: "marks" });
  const chooser = svgElement("g", { class: "chooser" });
  const badges = svgElement("g", { class: "badges", "aria-hidden": "true" });
  const arrows = createArrows(corner);
  board.append(
    definitions,
    squares,
    highlights,
    coordinates,
    marks,
    shadows,
    pieces,
    arrows.element,
    badges,
    chooser,
  );
  /** The squares of the open chooser, and what each one stands for. */
  const choices = new Map<Square, Promotion>();

  const rectangles = new Map<Square, SVGRectElement>();
  for (let rank = 8; rank >= 1; rank--) {
    for (const file of FILES) {
      const square = `${file}${rank}` as Square;
      const rectangle = svgElement("rect", {
        width: "1",
        height: "1",
        "data-square": square,
      });
      rectangles.set(square, rectangle);
      squares.append(rectangle);
    }
  }

  /** Puts the squares and their names where they are seen from this side. */
  function turnTo(colour: Colour): void {
    bottom = colour;
    for (const [square, rectangle] of rectangles) {
      const { x, y } = corner(square);
      rectangle.setAttribute("x", `${x}`);
      rectangle.setAttribute("y", `${y}`);
    }
    drawCoordinates(coordinates, bottom);
  }

  function pieceShape(square: Square, piece: Piece): SVGUseElement {
    const element = svgElement("use", {
      href: `#piece-${piece.color}${piece.type}`,
      width: "1",
      height: "1",
    });
    const { x, y } = corner(square);
    element.style.transform = translate(x, y);
    return element;
  }

  function drawPiece(square: Square, piece: Piece): SVGUseElement {
    const element = pieceShape(square, piece);
    element.setAttribute("data-piece", `${piece.color}${piece.type}`);
    element.setAttribute("data-at", square);
    return element;
  }

  /** Whether the piece on this square may be picked up now. */
  const own = (square: Square) =>
    yourTurn() && game.position[square]?.color === game.turn;

  const movesTo = (from: Square, to: Square) =>
    movesFrom(game, from).filter((move) => move.to === to);

  /** A dot on an empty square, and a ring around a piece that can be taken. */
  function mark(square: Square, capture: boolean): SVGElement {
    const { x, y } = corner(square);
    const { color, dot, ring, ringWidth } = settings.marks;
    const circle = {
      cx: `${x + 0.5}`,
      cy: `${y + 0.5}`,
      "data-mark": capture ? "capture" : "move",
      "data-on": square,
    };
    return capture
      ? svgElement("circle", {
          ...circle,
          r: `${ring}`,
          fill: "none",
          stroke: color,
          "stroke-width": `${ringWidth}`,
        })
      : svgElement("circle", { ...circle, r: `${dot}`, fill: color });
  }

  /** Marks the piece that is pressed or chosen, and every square it may move to. */
  function colourSquares(): void {
    // A press on an own piece marks it at once, even if another one is chosen.
    const marked = press && own(press.square) ? press.square : chosen;
    for (const [square, rectangle] of rectangles) {
      const { x, y } = corner(square);
      const light = (x + y) % 2 === 0;
      const isLast = last.includes(square);
      const plain = isLast
        ? light
          ? colors.lastLightSquare
          : colors.lastDarkSquare
        : light
          ? colors.lightSquare
          : colors.darkSquare;
      const isMarked = square === marked;
      const isChecked = square === game.check;
      const special = isMarked
        ? colors.chosenSquare
        : isChecked
          ? colors.checkSquare
          : plain;
      rectangle.setAttribute("fill", special);
      rectangle.toggleAttribute("data-chosen", isMarked);
      rectangle.toggleAttribute("data-check", isChecked);
      rectangle.toggleAttribute("data-last", isLast);
    }
    highlightSquares(marked);
    const targets = marked ? movesFrom(game, marked) : [];
    marks.replaceChildren(
      ...[...new Map(targets.map((move) => [move.to, move.capture]))].map(
        ([square, capture]) => mark(square, capture),
      ),
    );
    lift(marked);
  }

  /** The shadow of a lifted piece on the square at this corner. */
  function shadow({ x, y }: { x: number; y: number }): SVGEllipseElement {
    const element = svgElement("ellipse", {
      cx: "0.5",
      cy: "0.88",
      rx: "0.34",
      ry: "0.09",
      fill: colors.outline,
      "fill-opacity": `${settings.shadowOpacity}`,
    });
    element.style.transform = translate(x, y);
    return element;
  }

  /** Holds up the piece that is pressed or chosen, and puts the one before it down. */
  function lift(square: Square | null): void {
    if (lifted) {
      const { x, y } = corner(lifted.square);
      lifted.piece.style.transform = translate(x, y);
      lifted = null;
    }
    shadows.replaceChildren();
    if (!square || movement.lift === 1) return;
    const piece = pieces.querySelector<SVGUseElement>(`[data-at="${square}"]`);
    if (!piece) return;
    const at = corner(square);
    piece.style.transform = raised(at.x, at.y, movement.lift);
    shadows.append(shadow(at));
    lifted = { piece, square };
  }

  /** "Yours" is the side at the bottom. */
  function highlightSquares(marked: Square | null): void {
    if (!highlighting) {
      highlights.replaceChildren();
      return;
    }
    const yours = guarded(game, bottom);
    const theirs = guarded(game, bottom === "w" ? "b" : "w");
    highlights.replaceChildren(
      ...[...rectangles.keys()].flatMap((square) => {
        const sides = [
          ...(yours.has(square) ? ["yours" as const] : []),
          ...(theirs.has(square) ? ["theirs" as const] : []),
        ];
        // The colour of the last move and of the chosen square stays around a tint.
        const edge =
          square === marked || last.includes(square) ? settings.highlights.edge : 0;
        return highlight(square, corner(square), sides, edge);
      }),
    );
  }

  /** Draws everything again from the game, so the screen cannot drift from it. */
  function draw(): void {
    pieces.replaceChildren(
      ...Object.entries(game.position).map(([square, piece]) =>
        drawPiece(square as Square, piece),
      ),
    );
    colourSquares();
  }

  /** Where the pointer is, in squares from the left top corner of the board. */
  function onBoard(event: PointerEvent): { x: number; y: number } {
    const box = board.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) / box.width) * 8,
      y: ((event.clientY - box.top) / box.height) * 8,
    };
  }

  function squareAt(event: PointerEvent): Square | null {
    const { x, y } = onBoard(event);
    if (x < 0 || x >= 8 || y < 0 || y >= 8) return null;
    const column = Math.floor(x);
    const row = Math.floor(y);
    return (
      bottom === "w"
        ? `${FILES.charAt(column)}${8 - row}`
        : `${FILES.charAt(7 - column)}${row + 1}`
    ) as Square;
  }

  /**
   * Moves the drawing of a piece from one square to another, as it is chosen to. A piece
   * that is `held` up already stays up on the way, and only comes down at the end.
   */
  function travel(
    element: SVGUseElement,
    from: Square,
    to: Square,
    { held = false, andBack = false } = {},
  ): void {
    pieces.append(element); // on top of the others while it moves
    const a = corner(from);
    const b = corner(to);
    const { ms, easing, lift: grown } = movement;
    const timing: KeyframeAnimationOptions = {
      duration: ms,
      easing,
      ...(andBack && { direction: "alternate", iterations: 2 }),
    };
    if (grown === 1) {
      element.animate(
        [{ transform: translate(a.x, a.y) }, { transform: translate(b.x, b.y) }],
        timing,
      );
      return;
    }
    element.animate(
      [
        { transform: raised(a.x, a.y, held ? grown : 1) },
        { transform: raised((a.x + b.x) / 2, (a.y + b.y) / 2, grown) },
        { transform: raised(b.x, b.y, 1) },
      ],
      timing,
    );
    const below = shadow(a);
    shadows.append(below);
    below.animate(
      [{ transform: translate(a.x, a.y) }, { transform: translate(b.x, b.y) }],
      timing,
    ).onfinish = () => below.remove();
  }

  /** Shows a piece coming from another square. */
  function slide(from: Square, to: Square, held = false): void {
    const element = pieces.querySelector<SVGUseElement>(`[data-at="${to}"]`);
    if (element) travel(element, from, to, { held });
  }

  /** Lets a lifted piece come down where it was dropped. */
  function settle(square: Square): void {
    const element = pieces.querySelector<SVGUseElement>(`[data-at="${square}"]`);
    if (!element) return;
    const { x, y } = corner(square);
    element.animate(
      [{ transform: raised(x, y, movement.lift) }, { transform: raised(x, y, 1) }],
      { duration: settings.settleMs, easing: "ease-out" },
    );
  }

  /** The piece that a move takes, and where it stood before the move. */
  function takenBy({ from, to, capture }: Move): [Square, Piece] | null {
    if (!capture) return null;
    // En passant takes the pawn beside the one that moves.
    const beside = `${to.charAt(0)}${from.charAt(1)}` as Square;
    const square = game.position[to] ? to : beside;
    const piece = game.position[square];
    return piece ? [square, piece] : null;
  }

  /** Lets a taken piece fade away, under the others. */
  function fade(square: Square, piece: Piece): void {
    const element = pieceShape(square, piece);
    element.setAttribute("data-taken", square);
    pieces.prepend(element);
    element.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: movement.ms,
      easing: "ease-in",
      fill: "forwards",
    }).onfinish = () => element.remove();
  }

  function closeChooser(): void {
    promoting = null;
    choices.clear();
    chooser.replaceChildren();
  }

  /** Shows the four pieces a pawn can become, from the last row inwards. */
  function openChooser(from: Square, to: Square, dragged: boolean): void {
    promoting = { from, to, dragged };
    chosen = null;
    draw();
    const dim = svgElement("rect", { width: "8", height: "8", fill: colors.dim });
    chooser.replaceChildren(dim);
    const file = to.charAt(0);
    const inwards = to.charAt(1) === "8" ? -1 : 1;
    PROMOTIONS.forEach((type, i) => {
      const square = `${file}${Number(to.charAt(1)) + i * inwards}` as Square;
      const { x, y } = corner(square);
      const cell = svgElement("rect", {
        x: `${x}`,
        y: `${y}`,
        width: "1",
        height: "1",
        fill: colors.chooser,
        stroke: colors.outline,
        "stroke-width": "0.02",
        "data-choose": type,
      });
      chooser.append(cell, pieceShape(square, { color: game.turn, type }));
      choices.set(square, type);
    });
  }

  /** Plays a move that the rules allow. A dragged piece is already where it goes. */
  function move(from: Square, to: Square, dragged: boolean, promotion?: Promotion): void {
    const allowed = movesTo(from, to);
    const chosenMove = allowed.find((one) => one.promotion === promotion);
    if (!chosenMove) {
      // A pawn reaching the last row: ask first what it becomes.
      if (allowed.length > 0) openChooser(from, to, dragged);
      else draw();
      return;
    }
    draggedThere = dragged;
    moved(chosenMove);
    draggedThere = false;
  }

  /** Shows a game, and slides the piece of the move that led to it. */
  function show(next: Game, move: Move | null, sliding = true): void {
    const king = move && game.position[move.from]?.type === "k";
    // The arrows were about the position that is gone.
    if (next !== game) arrows.clear();
    // Asked before the game moves on, while the taken piece is still there.
    const taken = move && sliding && next !== game ? takenBy(move) : null;
    // Also before the board is drawn again, which puts every piece down.
    const held = lifted !== null && lifted.square === move?.from;
    game = next;
    last = move ? [move.from, move.to] : [];
    lastShown = move;
    draw();
    if (!move || !sliding) return;
    const { from, to } = move;
    if (taken && movement.fade) fade(...taken);
    if (!draggedThere) slide(from, to, held);
    else if (movement.lift !== 1) settle(to);
    // Castling: the king moved two squares, and the rook comes along.
    const columns = FILES.indexOf(to.charAt(0)) - FILES.indexOf(from.charAt(0));
    if (king && Math.abs(columns) === 2) {
      const rank = from.charAt(1);
      const [start, end] = columns > 0 ? ["h", "f"] : ["a", "d"];
      slide(`${start}${rank}` as Square, `${end}${rank}` as Square);
    }
  }

  /** Calls off a pawn's move that waits for a choice. */
  function callOff(): void {
    closeChooser();
    colourSquares();
  }

  function follow(event: PointerEvent): void {
    if (!press) return;
    const element = pieces.querySelector<SVGUseElement>(`[data-at="${press.square}"]`);
    if (!element) return;
    const { x, y } = onBoard(event);
    // A slide that is still running would hold the piece back.
    for (const animation of element.getAnimations()) animation.cancel();
    pieces.append(element);
    const at = { x: x - 0.5, y: y - 0.5 };
    element.style.transform = raised(at.x, at.y, movement.lift);
    if (movement.lift !== 1) shadows.replaceChildren(shadow(at));
  }

  /** Shows what guards this square, or nothing if it was shown already. */
  function showGuards(square: Square): void {
    if (arrows.guarding === square) {
      arrows.unguard();
      return;
    }
    // In the colours of "Squares": yours is the side at the bottom.
    const { yours, theirs } = settings.highlights;
    arrows.guard(
      square,
      (["w", "b"] as const).flatMap((colour) =>
        guards(game, square, colour).map((from) => ({
          from,
          color: colour === bottom ? yours : theirs,
        })),
      ),
    );
  }

  function stopArrow(): void {
    drawing = null;
    arrows.preview("a1", null);
  }

  /** Forgets a press that will not be released, and puts its piece back. */
  function interrupt(): void {
    stopArrow();
    if (!press) return;
    press = null;
    board.classList.remove("dragging");
    draw();
  }

  board.addEventListener("pointerdown", (event) => {
    // A second finger and the middle and other mouse buttons do nothing.
    const right = event.button === 2;
    if (!event.isPrimary || (event.button !== 0 && !right)) return;
    interrupt();
    const square = squareAt(event);
    if (!square) return;
    event.preventDefault();
    if (right || arrowsOn) {
      if (promoting) return callOff();
      board.setPointerCapture(event.pointerId);
      drawing = { pointerId: event.pointerId, from: square, dragged: false };
      return;
    }
    if (promoting) {
      const { from, to, dragged } = promoting;
      const type = choices.get(square);
      if (type) {
        closeChooser();
        move(from, to, dragged, type);
      } else callOff();
      return;
    }
    // Selecting another square lets go of the guards that are shown.
    if (square !== arrows.guarding) arrows.unguard();
    board.setPointerCapture(event.pointerId);
    press = {
      pointerId: event.pointerId,
      square,
      x: event.clientX,
      y: event.clientY,
      dragging: false,
    };
    colourSquares();
  });

  board.addEventListener("pointermove", (event) => {
    if (drawing && event.pointerId === drawing.pointerId) {
      if (event.buttons === 0) return stopArrow();
      const over = squareAt(event);
      if (over !== drawing.from) drawing.dragged = true;
      arrows.preview(drawing.from, over);
      return;
    }
    if (!press || event.pointerId !== press.pointerId) return;
    // The button was released somewhere that did not tell us.
    if (event.buttons === 0) return interrupt();
    const far =
      Math.hypot(event.clientX - press.x, event.clientY - press.y) >=
      settings.dragStartPx;
    if (!press.dragging) {
      if (!far || !own(press.square)) return;
      press.dragging = true;
      chosen = null;
      colourSquares();
      board.classList.add("dragging");
    }
    follow(event);
  });

  board.addEventListener("pointerup", (event) => {
    if (drawing && event.pointerId === drawing.pointerId) {
      const { from, dragged } = drawing;
      const to = squareAt(event);
      stopArrow();
      if (to && to !== from) {
        arrows.unguard();
        arrows.toggle(from, to);
      } else if (to && !dragged) showGuards(to);
      return;
    }
    if (!press || event.pointerId !== press.pointerId) return;
    const { square, dragging } = press;
    press = null;
    board.classList.remove("dragging");
    const from = chosen;
    if (dragging) {
      // Outside the board there is no square, so the piece goes back.
      move(square, squareAt(event) ?? square, true);
    } else if (squareAt(event) !== square) {
      // Released somewhere else, also off the board: the player calls it off.
      colourSquares();
    } else if (own(square)) {
      chosen = from === square ? null : square; // the chosen piece again cancels
      colourSquares();
    } else {
      chosen = null;
      if (from) move(from, square, false);
      else colourSquares();
    }
  });

  for (const type of ["pointercancel", "lostpointercapture"] as const) {
    board.addEventListener(type, (event) => {
      if (event.pointerId === (press ?? drawing)?.pointerId) {
        interrupt();
      }
    });
  }
  window.addEventListener("blur", interrupt);
  // A press anywhere else on the page calls the choice off too.
  document.addEventListener("pointerdown", (event) => {
    if (promoting && !board.contains(event.target as Node)) callOff();
  });
  board.addEventListener("contextmenu", (event) => event.preventDefault());

  turnTo("w");
  draw();
  return {
    element: board,
    show,
    number(numbers) {
      badges.replaceChildren(
        ...[...numbers].map(([square, text]) => {
          const { x, y } = corner(square);
          const badge = svgElement("g", { "data-badge": square });
          const width = 0.1 + text.length * 0.16;
          const behind = svgElement("rect", {
            x: `${x + 0.98 - width}`,
            y: `${y + 0.02}`,
            width: `${width}`,
            height: "0.3",
            rx: "0.15",
            fill: colors.badge,
            stroke: colors.outline,
            "stroke-width": "0.02",
          });
          const label = svgElement("text", {
            x: `${x + 0.98 - width / 2}`,
            y: `${y + 0.17}`,
            dy: "0.35em",
            "text-anchor": "middle",
            "font-size": "0.24",
            fill: colors.outline,
          });
          label.textContent = text;
          badge.append(behind, label);
          return badge;
        }),
      );
    },
    move(next) {
      movement = settings.movements[next];
      colourSquares();
    },
    preview() {
      draw();
      if (lastShown) return slide(lastShown.from, lastShown.to);
      // No move yet: a knight goes out and back.
      const [from, to] = (bottom === "w" ? ["g1", "f3"] : ["b8", "c6"]) as [
        Square,
        Square,
      ];
      const knight = pieces.querySelector<SVGUseElement>(`[data-at="${from}"]`);
      if (knight) travel(knight, from, to, { andBack: true });
    },
    drawArrows(on) {
      interrupt();
      arrowsOn = on;
      chosen = null;
      colourSquares();
    },
    highlight(on) {
      highlighting = on;
      colourSquares();
    },
    reset(colour) {
      interrupt();
      closeChooser();
      chosen = null;
      turnTo(colour);
    },
  };
}
