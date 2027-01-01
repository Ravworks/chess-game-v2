// The marks on the squares a piece may move to, in the three styles that the human can
// choose from. The styles that are not chosen are removed later.
import { settings } from "../settings.ts";
import { svgElement } from "./svg.ts";

export const MARK_STYLES = { dots: "Dots", tint: "Tint", corners: "Corners" } as const;

export type MarkStyle = keyof typeof MARK_STYLES;

/** A mark for the square whose left top corner is at x, y. */
export function drawMark(
  style: MarkStyle,
  x: number,
  y: number,
  capture: boolean,
): SVGElement {
  const { dots, tint, corners } = settings.marks;
  if (style === "tint") {
    return svgElement("rect", {
      x: `${x}`,
      y: `${y}`,
      width: "1",
      height: "1",
      fill: capture ? tint.capture : tint.move,
    });
  }
  if (style === "corners") {
    const s = capture ? corners.capture : corners.move;
    const path =
      `M${x} ${y}h${s}l${-s} ${s}z M${x + 1} ${y}v${s}l${-s} ${-s}z ` +
      `M${x + 1} ${y + 1}h${-s}l${s} ${-s}z M${x} ${y + 1}v${-s}l${s} ${s}z`;
    return svgElement("path", { d: path, fill: corners.color });
  }
  const circle = { cx: `${x + 0.5}`, cy: `${y + 0.5}` };
  return capture
    ? svgElement("circle", {
        ...circle,
        r: `${dots.ring}`,
        fill: "none",
        stroke: dots.color,
        "stroke-width": `${dots.ringWidth}`,
      })
    : svgElement("circle", { ...circle, r: `${dots.dot}`, fill: dots.color });
}
