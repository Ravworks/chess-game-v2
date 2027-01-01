// Shows the position.
import { type Piece, type Position, type Square, startPosition } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { PIECE_SHAPES } from "./pieces.ts";

const FILES = "abcdefgh";
const SVG = "http://www.w3.org/2000/svg";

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

export function showBoard(parent: HTMLElement): void {
  const { colors } = settings;
  const position: Position = startPosition();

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
  board.append(definitions, squares, pieces);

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

  for (const [square, rectangle] of rectangles) {
    const { x, y } = corner(square);
    rectangle.setAttribute(
      "fill",
      (x + y) % 2 === 0 ? colors.lightSquare : colors.darkSquare,
    );
  }

  /** Draws the pieces from the position. */
  function draw(): void {
    pieces.replaceChildren(
      ...Object.entries(position).map(([square, piece]) =>
        drawPiece(square as Square, piece),
      ),
    );
  }

  draw();
  parent.append(board);
}
