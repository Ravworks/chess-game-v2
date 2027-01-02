// The written record of the game: one numbered line for each turn.
import type { Match, Ply } from "../game/index.ts";
import { notation } from "../rules/index.ts";

export function createMoves(pick: (step: number) => void): {
  element: HTMLElement;
  /** In a replay, `at` is how many of the moves are played: the last one is marked. */
  show(match: Match, at?: number): void;
} {
  const element = document.createElement("ol");
  element.className = "moves";
  element.setAttribute("aria-label", "Moves");
  /** Each move is written out once. */
  const written = new WeakMap<Ply, string>();
  let shown: readonly Ply[] = [];
  let marked: number | undefined;
  element.addEventListener("click", (event) => {
    const move = (event.target as Element).closest<HTMLElement>("[data-ply]");
    if (move) pick(Number(move.dataset.ply));
  });

  /** The newest move stays in view, and in a replay the marked one. */
  const follow = () => {
    if (marked === undefined) {
      element.scrollLeft = element.scrollWidth;
      element.scrollTop = element.scrollHeight;
      return;
    }
    const move = element.querySelector('[aria-current="step"]');
    if (move) move.scrollIntoView({ block: "nearest", inline: "nearest" });
    else element.scrollTo(0, 0);
  };
  // Also when the list changes size, as after turning the screen.
  new ResizeObserver(follow).observe(element);

  function span(text: string): HTMLSpanElement {
    const part = document.createElement("span");
    part.textContent = text;
    return part;
  }

  /** One move in the list, which a replay goes to when it is tapped. */
  function moveSpan(texts: readonly string[], i: number): HTMLSpanElement {
    const part = span(texts[i] ?? "");
    if (i >= texts.length) return part;
    part.dataset.ply = `${i + 1}`;
    if (marked === i + 1) part.setAttribute("aria-current", "step");
    return part;
  }

  return {
    element,
    show({ start, history }, at) {
      // Nothing new: the player's scrolling is left alone.
      if (history === shown && at === marked) return;
      marked = at;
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
        turn.append(span(`${i / 2 + 1}.`), moveSpan(texts, i), moveSpan(texts, i + 1));
        turns.push(turn);
      }
      element.replaceChildren(...turns);
      follow();
    },
  };
}
