// The arrows you draw to plan a move. They are only a drawing: the game never sees them.
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { svgElement } from "./svg.ts";

type Point = { x: number; y: number };

/** The outline of an arrow from the middle of one square to the middle of another. */
function outline(from: Point, to: Point): string {
  const { width, head, headWidth, start } = settings.arrows;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  const at = (forward: number, side: number) =>
    `${from.x + 0.5 + along.x * forward - along.y * side} ${from.y + 0.5 + along.y * forward + along.x * side}`;
  const neck = length - head;
  return `M${at(start, width / 2)}L${at(neck, width / 2)}L${at(neck, headWidth / 2)}L${at(length, 0)}L${at(neck, -headWidth / 2)}L${at(neck, -width / 2)}L${at(start, -width / 2)}z`;
}

export function createArrows(corner: (square: Square) => Point): {
  element: SVGGElement;
  /** Draws the arrow, or removes it if it is there. */
  toggle(from: Square, to: Square): void;
  /**
   * Shows an arrow from each guard to this square, and outlines it, until `unguard`.
   * They are apart from the arrows you draw.
   */
  guard(square: Square, guards: readonly { from: Square; color: string }[]): void;
  unguard(): void;
  /** The square whose guards are shown. */
  readonly guarding: Square | null;
  /** Shows the arrow that is being drawn, or none with null. */
  preview(from: Square, to: Square | null): void;
  clear(): void;
} {
  const element = svgElement("g", { class: "arrows", "aria-hidden": "true" });
  const drawn = svgElement("g", {});
  const coming = svgElement("g", {});
  const guards = svgElement("g", {});
  element.append(guards, drawn, coming);
  let guarding: Square | null = null;

  function unguard(): void {
    guarding = null;
    guards.replaceChildren();
  }

  function arrow(
    from: Square,
    to: Square,
    name: string,
    color: string = settings.arrows.color,
  ): SVGPathElement {
    return svgElement("path", {
      [name]: `${from}${to}`,
      d: outline(corner(from), corner(to)),
      fill: color,
      "fill-opacity": `${settings.arrows.opacity}`,
    });
  }

  return {
    element,
    toggle(from, to) {
      const there = drawn.querySelector(`[data-arrow="${from}${to}"]`);
      if (there) there.remove();
      else drawn.append(arrow(from, to, "data-arrow"));
    },
    preview(from, to) {
      coming.replaceChildren(
        ...(to && to !== from ? [arrow(from, to, "data-preview")] : []),
      );
    },
    guard(square, from) {
      unguard();
      guarding = square;
      const { x, y } = corner(square);
      const { outlineWidth, color } = settings.arrows;
      guards.append(
        svgElement("rect", {
          "data-guarding": square,
          x: `${x + outlineWidth / 2}`,
          y: `${y + outlineWidth / 2}`,
          width: `${1 - outlineWidth}`,
          height: `${1 - outlineWidth}`,
          fill: "none",
          stroke: color,
          "stroke-width": `${outlineWidth}`,
        }),
        ...from.map((one) => arrow(one.from, square, "data-guard", one.color)),
      );
    },
    unguard,
    get guarding() {
      return guarding;
    },
    clear() {
      unguard();
      drawn.replaceChildren();
      coming.replaceChildren();
    },
  };
}
