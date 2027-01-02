// The best moves the bot saw, with their scores.
import { lastChoice, type Match } from "../game/index.ts";
import { notation, type Square } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { NAMES, OPPONENTS, SCORES, scoreText } from "./status.ts";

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

/** The numbers of the best options on the squares they go to, such as "1 3". */
export function numbered(match: Match, replay = false): Map<Square, string> {
  const numbers = new Map<Square, string>();
  // Between two bots the next one starts to think at once, so they stay.
  if (match.thinking && match.setup.kind !== "watch") return numbers;
  // A replay shows only what the bot saw for the move on the board.
  if (replay && !match.history.at(-1)?.choice) return numbers;
  const choice = lastChoice(match);
  choice?.options.slice(0, settings.boardOptions).forEach(({ move }, i) => {
    const before = numbers.get(move.to);
    numbers.set(move.to, before ? `${before} ${i + 1}` : `${i + 1}`);
  });
  return numbers;
}

export function createPanel(): {
  element: HTMLElement;
  /** In a replay, only the options for the move on the board are shown. */
  show(match: Match, replay?: boolean): void;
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
    show(match, replay = false) {
      const { setup } = match;
      if (replay && !match.history.at(-1)?.choice) {
        heading.textContent = "No bot made this move";
        if (match.history.length === 0) heading.textContent = "The start of the game";
        list.replaceChildren();
        return;
      }
      if (setup.kind === "self") {
        heading.textContent = "You move both sides";
        list.replaceChildren();
        return;
      }
      const choice = lastChoice(match);
      // Between two bots, the colour says which one it is.
      const colour = choice && setup.kind === "watch" ? ` (${NAMES[choice.colour]})` : "";
      heading.textContent = choice
        ? `${OPPONENTS[choice.bot]}${colour}: ${SCORES[choice.bot]}`
        : setup.kind === "bot"
          ? `${OPPONENTS[setup.bot]} shows its options after it moves`
          : "Each bot shows its options after it moves";
      if (!choice) {
        list.replaceChildren();
        return;
      }
      const lengths = barLengths(
        choice.options.map((one) => one.score),
        choice.bot === "random",
      );
      const rows = choice.options.map(({ move, score }, i) => {
        const row = document.createElement("li");
        if (move === choice.move) row.setAttribute("aria-current", "true");
        // The same number as on the board. The rows after those have none.
        row.append(span("number", i < settings.boardOptions ? `${i + 1}` : ""));
        row.append(span("move", notation(choice.from, move)));
        const track = span("track", "");
        const bar = span("bar", "");
        bar.style.width = `${Math.round((lengths[i] as number) * 100)}%`;
        track.append(bar);
        row.append(track, span("score", scoreText(choice.bot, score)));
        return row;
      });
      list.replaceChildren(...rows);
    },
  };
}
