// Ways of moving to compare, while the human chooses (D-1). It takes the place of the
// bot's options, as "New game" does. It goes away with the choice.
import { settings } from "../settings.ts";
import type { Movement } from "./board.ts";
import { button } from "./button.ts";
import { row } from "./setup.ts";

const MOVEMENTS = Object.fromEntries(
  Object.entries(settings.movements).map(([key, { name }]) => [key, name]),
) as Record<Movement, string>;

export function createOptions(
  movement: (chosen: Movement) => void,
  done: () => void,
): { element: HTMLElement } {
  const element = document.createElement("section");
  element.className = "options";
  element.setAttribute("aria-label", "Options");
  element.hidden = true;

  const moving = row<Movement>("Moves", "Movement", MOVEMENTS, "quick", movement);
  const actions = document.createElement("div");
  actions.className = "actions";
  actions.append(button("Done", done));
  element.append(moving.element, actions);

  return { element };
}
