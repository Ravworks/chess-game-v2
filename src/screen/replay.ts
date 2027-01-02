// Stepping through the last game. It changes nothing in the game.
import type { Match } from "../game/index.ts";
import { settings } from "../settings.ts";
import { button } from "./button.ts";

/** A game as it was after `step` of its moves. */
export type View = {
  readonly record: Match;
  readonly step: number;
  /** The game up to that step, which is shown as a game is. */
  readonly match: Match;
  /** Whether this is one step on from what was shown, so the piece is seen to move. */
  readonly forward: boolean;
};

const STEPS = [
  { text: "«", name: "To the start", key: "Home", to: () => 0 },
  { text: "‹", name: "One move back", key: "ArrowLeft", to: (step: number) => step - 1 },
  { text: "›", name: "One move on", key: "ArrowRight", to: (step: number) => step + 1 },
  { text: "»", name: "To the end", key: "End", to: () => Number.POSITIVE_INFINITY },
];

export function createReplay(
  board: Element,
  show: (view: View) => void,
  back: () => void,
): {
  /** The buttons. */
  element: HTMLElement;
  readonly active: boolean;
  /** Shows the start of this game. */
  open(record: Match): void;
  /** Shows the position after this many moves. Nothing happens without a replay. */
  go(step: number): void;
} {
  let record: Match | null = null;
  let step = 0;
  /** How far the wheel has turned towards the next step. */
  let turned = 0;

  const element = document.createElement("div");
  element.className = "replay";
  element.hidden = true;
  /** Drags through the whole game. */
  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = "0";
  slider.step = "1";
  slider.setAttribute("aria-label", "Move in the replay");
  slider.addEventListener("input", () => go(Number(slider.value)));
  element.append(slider);
  const buttons = STEPS.map(({ text, name, to }) => {
    const one = button(text, () => go(to(step)));
    one.setAttribute("aria-label", name);
    element.append(one);
    return { one, to };
  });
  element.append(
    button("Back", () => {
      record = null;
      element.hidden = true;
      back();
    }),
  );

  function render(forward: boolean): void {
    if (!record) return;
    for (const { one, to } of buttons) {
      one.disabled = Math.min(Math.max(to(step), 0), record.history.length) === step;
    }
    slider.max = `${record.history.length}`;
    slider.value = `${step}`;
    const match = { ...record, history: record.history.slice(0, step) };
    show({ record, step, match, forward });
  }

  function go(next: number): void {
    if (!record) return;
    const to = Math.min(Math.max(next, 0), record.history.length);
    if (to === step) return;
    const forward = to === step + 1;
    step = to;
    render(forward);
  }

  document.addEventListener("keydown", (event) => {
    const pressed = STEPS.find((one) => one.key === event.key);
    // With these held, the key is the browser's, such as Back or to the page's end.
    if (!record || !pressed || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    // The key presses its button. Held down, it steps on without a sound for each step.
    const one = buttons[STEPS.indexOf(pressed)]?.one;
    if (event.repeat) go(pressed.to(step));
    else one?.click();
  });

  board.addEventListener("wheel", (event) => {
    const { deltaY, deltaMode, ctrlKey, metaKey } = event as WheelEvent;
    // With Ctrl or Cmd, and for a pinch on a touchpad, the wheel zooms the page.
    if (!record || ctrlKey || metaKey) return;
    event.preventDefault();
    // A mouse wheel gives one large turn, and a touchpad many small ones.
    turned += deltaMode === 0 ? deltaY : Math.sign(deltaY) * settings.wheelStepPx;
    if (Math.abs(turned) < settings.wheelStepPx) return;
    go(step + Math.sign(turned));
    turned = 0;
  });

  return {
    element,
    get active() {
      return record !== null;
    },
    open(next) {
      record = next;
      step = 0;
      turned = 0;
      element.hidden = false;
      render(false);
    },
    go,
  };
}
