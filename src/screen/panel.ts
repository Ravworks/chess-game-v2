// The best moves the bot saw, with their scores.
import type { Match } from "../game/index.ts";
import { notation } from "../rules/index.ts";
import { OPPONENTS, SCORES, scoreText } from "./status.ts";

export function createPanel(): { element: HTMLElement; show(match: Match): void } {
  const element = document.createElement("section");
  element.className = "panel";
  element.setAttribute("aria-label", "The bot's options");
  const heading = document.createElement("h2");
  const list = document.createElement("ol");
  element.append(heading, list);

  return {
    element,
    show({ opponent, choice }) {
      if (opponent === "self") {
        heading.textContent = "You move both sides";
        list.replaceChildren();
        return;
      }
      heading.textContent = choice
        ? `${OPPONENTS[opponent]}: ${SCORES[opponent]}`
        : `${OPPONENTS[opponent]} shows its options after it moves`;
      const rows = (choice?.options ?? []).map(({ move, score }) => {
        const row = document.createElement("li");
        if (move === choice?.move) row.setAttribute("aria-current", "true");
        const name = document.createElement("span");
        name.className = "move";
        name.textContent = notation(choice?.from as NonNullable<Match["game"]>, move);
        const value = document.createElement("span");
        value.className = "score";
        value.textContent = scoreText(opponent, score);
        row.append(name, value);
        return row;
      });
      list.replaceChildren(...rows);
    },
  };
}
