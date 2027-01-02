// The squares each side guards, as a tint.
import type { Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { svgElement } from "./svg.ts";

type Side = "yours" | "theirs";

/** What marks one square. `edge` is left free around it, for the colour below. */
export function highlight(
  square: Square,
  { x, y }: { x: number; y: number },
  sides: readonly Side[],
  edge: number,
): SVGElement[] {
  const { tintOpacity } = settings.highlights;
  const [left, top, right, bottom] = [x + edge, y + edge, x + 1 - edge, y + 1 - edge];
  return sides.map((side) => {
    // A square of both is cut in two from corner to corner: yours below.
    const half =
      side === "yours"
        ? `M${left} ${top}L${right} ${bottom}H${left}z`
        : `M${left} ${top}H${right}V${bottom}z`;
    const whole = `M${left} ${top}H${right}V${bottom}H${left}z`;
    return svgElement("path", {
      "data-guarded": side,
      "data-on": square,
      d: sides.length === 2 ? half : whole,
      fill: settings.highlights[side],
      "fill-opacity": `${tintOpacity}`,
    });
  });
}
