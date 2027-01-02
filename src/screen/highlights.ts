// The squares each side can move to or guards, in the style that is chosen.
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { svgElement } from "./svg.ts";

/** How the squares are shown. The human chooses one of the three (D-1). */
export type Style = "tint" | "corners" | "frames";

type Side = "yours" | "theirs";

/** A triangle in the left bottom corner for you, and left top for the other side. */
function corner(x: number, y: number, side: Side): string {
  const size = settings.highlights.corner;
  return side === "yours"
    ? `M${x} ${y + 1}h${size}l${-size} ${-size}z`
    : `M${x} ${y}h${size}l${-size} ${size}z`;
}

/** What marks one square. `edge` is left free around a tint, for the colour below. */
export function highlight(
  style: Style,
  square: Square,
  { x, y }: { x: number; y: number },
  sides: readonly Side[],
  edge: number,
): SVGElement[] {
  const { yours, theirs, tintOpacity, frameWidth } = settings.highlights;
  const colors = { yours, theirs };
  return sides.map((side) => {
    const data = { "data-reach": side, "data-on": square };
    if (style === "corners") {
      return svgElement("path", { ...data, d: corner(x, y, side), fill: colors[side] });
    }
    if (style === "frames") {
      // Yours outside, theirs inside it.
      const inset = frameWidth / 2 + (side === "theirs" ? frameWidth : 0);
      return svgElement("rect", {
        ...data,
        x: `${x + inset}`,
        y: `${y + inset}`,
        width: `${1 - 2 * inset}`,
        height: `${1 - 2 * inset}`,
        fill: "none",
        stroke: colors[side],
        "stroke-width": `${frameWidth}`,
      });
    }
    const [left, top, right, bottom] = [x + edge, y + edge, x + 1 - edge, y + 1 - edge];
    // A square of both is cut in two from corner to corner: yours below.
    const half =
      side === "yours"
        ? `M${left} ${top}L${right} ${bottom}H${left}z`
        : `M${left} ${top}H${right}V${bottom}z`;
    const whole = `M${left} ${top}H${right}V${bottom}H${left}z`;
    return svgElement("path", {
      ...data,
      d: sides.length === 2 ? half : whole,
      fill: colors[side],
      "fill-opacity": `${tintOpacity}`,
    });
  });
}
