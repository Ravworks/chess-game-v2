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
  /** Shows the arrow that is being drawn, or none with null. */
  preview(from: Square, to: Square | null): void;
  clear(): void;
} {
  const element = svgElement("g", { class: "arrows", "aria-hidden": "true" });
  const drawn = svgElement("g", {});
  const coming = svgElement("g", {});
  element.append(drawn, coming);

  function arrow(from: Square, to: Square, name: string): SVGPathElement {
    return svgElement("path", {
      [name]: `${from}${to}`,
      d: outline(corner(from), corner(to)),
      fill: settings.arrows.color,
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
    clear() {
      drawn.replaceChildren();
      coming.replaceChildren();
    },
  };
}
