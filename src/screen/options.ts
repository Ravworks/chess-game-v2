// Sounds to compare, while the human chooses (D-1). It takes the place of the bot's
// options, as "New game" does. It goes away with the choice.
import { settings } from "../settings.ts";
import { button } from "./button.ts";
import { row } from "./setup.ts";
import type { SoundSet } from "./sounds.ts";

const SOUNDS = Object.fromEntries(
  Object.entries(settings.sounds.sets).map(([key, { name }]) => [key, name]),
) as Record<SoundSet, string>;

export function createOptions(
  sound: (chosen: SoundSet) => void,
  done: () => void,
): { element: HTMLElement } {
  const element = document.createElement("section");
  element.className = "options";
  element.setAttribute("aria-label", "Options");
  element.hidden = true;

  const sounding = row<SoundSet>("Sound", "Sound", SOUNDS, "tones", sound);
  const hint = document.createElement("p");
  hint.className = "hint";
  hint.textContent = "A choice of sound plays: move, capture, check, end.";
  const actions = document.createElement("div");
  actions.className = "done";
  actions.append(button("Done", done));
  element.append(sounding.element, hint, actions);

  return { element };
}
