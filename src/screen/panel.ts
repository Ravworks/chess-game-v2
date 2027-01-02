// The best moves the bot saw, with their scores.
import type { Match } from "../game/index.ts";
import { notation, type Square } from "../rules/index.ts";
import type { settings } from "../settings.ts";
import { OPPONENTS, SCORES, scoreText } from "./status.ts";

export type PanelStyle = typeof settings.panelStyle;

/**
 * How long each score's bar is, from 0 to 1. Chances are compared with the largest one.
 * Points can be below zero, so they are compared with the lowest one shown.
 */
export function barLengths(scores: readonly number[], chances: boolean): number[] {
  const finite = scores.filter(Number.isFinite);
  const high = Math.max(...finite);
  const low = chances ? 0 : Math.min(...finite);
  const room = chances ? 0 : 1; // so that the lowest still shows a little
  return scores.map((score) => {
    if (!Number.isFinite(score)) return score > 0 ? 1 : 0;
    return (score - low + room) / (high - low + room || 1);
  });
}

/** The numbers of the options on the squares they go to, such as "1 3". */
export function numbered({ choice, thinking }: Match): Map<Square, string> {
  const numbers = new Map<Square, string>();
  if (thinking) return numbers;
  choice?.options.forEach(({ move }, i) => {
    const before = numbers.get(move.to);
    numbers.set(move.to, before ? `${before} ${i + 1}` : `${i + 1}`);
  });
  return numbers;
}

export function createPanel(): {
  element: HTMLElement;
  show(match: Match, style: PanelStyle): void;
} {
  const element = document.createElement("section");
  element.className = "panel";
  element.setAttribute("aria-label", "The bot's options");
  const heading = document.createElement("h2");
  const list = document.createElement("ol");
  element.append(heading, list);

  function span(name: string, text: string): HTMLSpanElement {
    const part = document.createElement("span");
    part.className = name;
    part.textContent = text;
    return part;
  }

  return {
    element,
    show({ opponent, choice }, style) {
      element.dataset.style = style;
      if (opponent === "self") {
        heading.textContent = "You move both sides";
        list.replaceChildren();
        return;
      }
      heading.textContent = choice
        ? `${OPPONENTS[opponent]}: ${SCORES[opponent]}`
        : `${OPPONENTS[opponent]} shows its options after it moves`;
      if (!choice) {
        list.replaceChildren();
        return;
      }
      const lengths = barLengths(
        choice.options.map((one) => one.score),
        opponent === "random",
      );
      const rows = choice.options.map(({ move, score }, i) => {
        const row = document.createElement("li");
        if (move === choice.move) row.setAttribute("aria-current", "true");
        if (style === "board") row.append(span("number", `${i + 1}`));
        row.append(span("move", notation(choice.from, move)));
        if (style === "bars") {
          const track = span("track", "");
          const bar = span("bar", "");
          bar.style.width = `${Math.round((lengths[i] as number) * 100)}%`;
          track.append(bar);
          row.append(track);
        }
        row.append(span("score", scoreText(opponent, score)));
        return row;
      });
      list.replaceChildren(...rows);
    },
  };
}
