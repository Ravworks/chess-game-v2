// The written record of the game: one numbered line for each turn.
import type { Match, Ply } from "../game/index.ts";
import { notation } from "../rules/index.ts";

export function createMoves(): { element: HTMLElement; show(match: Match): void } {
  const element = document.createElement("ol");
  element.className = "moves";
  element.setAttribute("aria-label", "Moves");
  /** Each move is written out once. */
  const written = new WeakMap<Ply, string>();
  let shown: readonly Ply[] = [];

  /** The newest move stays in view. */
  const follow = () => {
    element.scrollLeft = element.scrollWidth;
    element.scrollTop = element.scrollHeight;
  };
  // Also when the list changes size, as after turning the screen.
  new ResizeObserver(follow).observe(element);

  function span(text: string): HTMLSpanElement {
    const part = document.createElement("span");
    part.textContent = text;
    return part;
  }

  return {
    element,
    show({ start, history }) {
      // Nothing new: the player's scrolling is left alone.
      if (history === shown) return;
      shown = history;
      const texts = history.map((ply, i) => {
        const text =
          written.get(ply) ?? notation(history[i - 1]?.game ?? start, ply.move);
        written.set(ply, text);
        return text;
      });
      const turns: HTMLLIElement[] = [];
      for (let i = 0; i < texts.length; i += 2) {
        const turn = document.createElement("li");
        turn.className = "turn";
        turn.append(span(`${i / 2 + 1}.`), span(texts[i] as string));
        turn.append(span(texts[i + 1] ?? ""));
        turns.push(turn);
      }
      element.replaceChildren(...turns);
      follow();
    },
  };
}
