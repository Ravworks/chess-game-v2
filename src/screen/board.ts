// Shows the position and passes on what the player does. It never decides what is
// allowed: that is movePiece in src/rules.
import {
  movePiece,
  type Piece,
  type Position,
  type Square,
  startPosition,
} from "../rules/index.ts";
import { settings } from "../settings.ts";
import { PIECE_SHAPES } from "./pieces.ts";

const FILES = "abcdefgh";
const SVG = "http://www.w3.org/2000/svg";

/** A press that has not been released yet. */
type Press = {
  pointerId: number;
  square: Square;
  x: number;
  y: number;
  dragging: boolean;
};

function svgElement<K extends keyof SVGElementTagNameMap>(
  name: K,
  attributes: Record<string, string>,
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

/** The left top corner of a square on a board of 8 by 8, with white at the bottom. */
function corner(square: Square): { x: number; y: number } {
  return { x: FILES.indexOf(square.charAt(0)), y: 8 - Number(square.charAt(1)) };
}

const translate = (x: number, y: number) => `translate(${x}px, ${y}px)`;

/**
 * The names of the columns along the bottom and of the rows along the left, as used to
 * write down moves. They sit in a corner of the edge squares, under the pieces.
 */
function drawCoordinates(): SVGGElement {
  const { color, size, inset } = settings.coordinates;
  const group = svgElement("g", {
    class: "coordinates",
    fill: color,
    "font-size": `${size}`,
    "aria-hidden": "true",
  });
  const label = (name: string, attributes: Record<string, string>) => {
    const text = svgElement("text", attributes);
    text.textContent = name;
    group.append(text);
  };
  [...FILES].forEach((file, column) => {
    label(file, {
      x: `${column + 1 - inset}`,
      y: `${8 - inset}`,
      "text-anchor": "end",
    });
  });
  for (let rank = 1; rank <= 8; rank++) {
    label(`${rank}`, { x: `${inset}`, y: `${8 - rank + inset}`, dy: "0.75em" });
  }
  return group;
}

export function showBoard(parent: HTMLElement): void {
  const { colors } = settings;
  let position: Position = startPosition();
  let chosen: Square | null = null;
  let press: Press | null = null;

  const board = svgElement("svg", {
    viewBox: "0 0 8 8",
    role: "img",
    "aria-label": "Chess board",
    class: "board",
  });
  const definitions = svgElement("defs", {});
  for (const [type, shape] of Object.entries(PIECE_SHAPES)) {
    const symbol = svgElement("symbol", { id: `shape-${type}`, viewBox: "0 0 45 45" });
    symbol.innerHTML = shape;
    definitions.append(symbol);
  }
  const squares = svgElement("g", {});
  const pieces = svgElement("g", {});
  const coordinates = drawCoordinates();
  board.append(definitions, squares, coordinates, pieces);

  const rectangles = new Map<Square, SVGRectElement>();
  for (let rank = 8; rank >= 1; rank--) {
    for (const file of FILES) {
      const square = `${file}${rank}` as Square;
      const { x, y } = corner(square);
      const rectangle = svgElement("rect", {
        x: `${x}`,
        y: `${y}`,
        width: "1",
        height: "1",
        "data-square": square,
      });
      rectangles.set(square, rectangle);
      squares.append(rectangle);
    }
  }

  function drawPiece(square: Square, piece: Piece): SVGUseElement {
    const white = piece.color === "w";
    const element = svgElement("use", {
      href: `#shape-${piece.type}`,
      width: "1",
      height: "1",
      fill: white ? colors.whitePiece : colors.blackPiece,
      stroke: colors.pieceOutline,
      "stroke-width": "1.5",
      "stroke-linejoin": "round",
      "data-piece": `${piece.color}${piece.type}`,
      "data-at": square,
    });
    element.style.setProperty(
      "--detail",
      white ? colors.pieceOutline : colors.blackPieceDetail,
    );
    const { x, y } = corner(square);
    element.style.transform = translate(x, y);
    return element;
  }

  function colourSquares(): void {
    // A press on a piece marks it at once, unless another piece is already chosen.
    const marked = press?.dragging ? press.square : (chosen ?? press?.square);
    for (const [square, rectangle] of rectangles) {
      const { x, y } = corner(square);
      const plain = (x + y) % 2 === 0 ? colors.lightSquare : colors.darkSquare;
      const mark = square === marked && position[square];
      rectangle.setAttribute("fill", mark ? colors.chosenSquare : plain);
      rectangle.toggleAttribute("data-chosen", Boolean(mark));
    }
  }

  /** Draws everything again from the position, so the screen cannot drift from it. */
  function draw(): void {
    pieces.replaceChildren(
      ...Object.entries(position).map(([square, piece]) =>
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
    return `${FILES.charAt(Math.floor(x))}${8 - Math.floor(y)}` as Square;
  }

  function move(from: Square, to: Square, slide: boolean): void {
    const next = movePiece(position, from, to);
    const moved = next !== position;
    position = next;
    draw();
    if (!moved || !slide) return;
    const element = pieces.querySelector<SVGUseElement>(`[data-at="${to}"]`);
    if (!element) return;
    pieces.append(element); // on top of the others while it slides
    const a = corner(from);
    const b = corner(to);
    element.animate(
      [{ transform: translate(a.x, a.y) }, { transform: translate(b.x, b.y) }],
      { duration: settings.slideMs, easing: "ease-out" },
    );
  }

  function follow(event: PointerEvent): void {
    if (!press) return;
    const element = pieces.querySelector<SVGUseElement>(`[data-at="${press.square}"]`);
    if (!element) return;
    const { x, y } = onBoard(event);
    // A slide that is still running would hold the piece back.
    for (const animation of element.getAnimations()) animation.cancel();
    pieces.append(element);
    element.style.transform = translate(x - 0.5, y - 0.5);
  }

  /** Forgets a press that will not be released, and puts its piece back. */
  function interrupt(): void {
    if (!press) return;
    press = null;
    board.classList.remove("dragging");
    draw();
  }

  board.addEventListener("pointerdown", (event) => {
    // A second finger and the other mouse buttons do nothing.
    if (!event.isPrimary || event.button !== 0) return;
    interrupt();
    const square = squareAt(event);
    if (!square) return;
    event.preventDefault();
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
    if (!press || event.pointerId !== press.pointerId) return;
    // The button was released somewhere that did not tell us.
    if (event.buttons === 0) return interrupt();
    const far =
      Math.hypot(event.clientX - press.x, event.clientY - press.y) >=
      settings.dragStartPx;
    if (!press.dragging) {
      if (!far || !position[press.square]) return;
      press.dragging = true;
      chosen = null;
      colourSquares();
      board.classList.add("dragging");
    }
    follow(event);
  });

  board.addEventListener("pointerup", (event) => {
    if (!press || event.pointerId !== press.pointerId) return;
    const { square, dragging } = press;
    press = null;
    board.classList.remove("dragging");
    if (dragging) {
      // Outside the board there is no square, so the piece goes back.
      const to = squareAt(event);
      move(square, to ?? square, false);
    } else if (!squareAt(event)) {
      // Released off the board: the player calls it off.
      colourSquares();
    } else if (chosen) {
      const from = chosen;
      chosen = null;
      move(from, square, true); // the chosen square itself cancels
    } else {
      if (position[square]) chosen = square;
      colourSquares();
    }
  });

  for (const type of ["pointercancel", "lostpointercapture"] as const) {
    board.addEventListener(type, (event) => {
      if (press && event.pointerId === press.pointerId) {
        interrupt();
      }
    });
  }
  window.addEventListener("blur", interrupt);
  board.addEventListener("contextmenu", (event) => event.preventDefault());

  draw();
  parent.append(board);
}
