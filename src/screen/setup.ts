// The choices for a new game. It takes the place of the bot's options, so that the
// board stays in view.
import type { BotName } from "../bots/index.ts";
import type { Colour, Setup } from "../game/index.ts";
import { button } from "./button.ts";
import { OPPONENTS } from "./status.ts";

const BOTS = Object.fromEntries(
  (["random", "greedy", "planner"] as const).map((bot) => [bot, OPPONENTS[bot]]),
) as Record<BotName, string>;

const COLOURS = { w: "White", b: "Black", random: "Random" } as const;

/** One row of buttons, of which one is pressed. `picked` hears of each press. */
export function row<Value extends string>(
  label: string,
  name: string,
  values: Record<Value, string>,
  start: Value,
  picked?: (value: Value) => void,
) {
  let value = start;
  const element = document.createElement("div");
  element.className = "choices";
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", name);
  const text = document.createElement("span");
  text.textContent = `${label}:`;
  element.append(text);
  const buttons = (Object.keys(values) as Value[]).map((one) => {
    const chosen = button(values[one], () => {
      choose(one);
      picked?.(one);
    });
    element.append(chosen);
    return { one, chosen };
  });
  function choose(next: Value): void {
    value = next;
    for (const { one, chosen } of buttons) {
      chosen.setAttribute("aria-pressed", `${one === value}`);
    }
  }
  choose(start);
  return {
    element,
    choose,
    get value() {
      return value;
    },
  };
}

export function createSetup(
  start: (setup: Setup) => void,
  back: () => void,
): {
  element: HTMLElement;
  /** Shows the setup, with the choices of the current game. */
  open(current: Setup): void;
  close(): void;
} {
  const element = document.createElement("section");
  element.className = "setup";
  element.setAttribute("aria-label", "New game");
  element.hidden = true;

  const bot = row<BotName>("Bot", "Bot", BOTS, "random");
  const colour = row<Colour | "random">("Colour", "Colour", COLOURS, "w");

  const white = row<BotName>("White", "White bot", BOTS, "greedy");
  const black = row<BotName>("Black", "Black bot", BOTS, "planner");

  /** The kinds of game, and the rows that belong to each. */
  const kinds = [
    {
      kind: "bot",
      text: "Play against a bot",
      rows: [bot.element, colour.element],
      setup: (): Setup => ({ kind: "bot", bot: bot.value, colour: colour.value }),
    },
    {
      kind: "self",
      text: "Move both sides yourself",
      rows: [],
      setup: (): Setup => ({ kind: "self" }),
    },
    {
      kind: "watch",
      text: "Watch two bots",
      rows: [white.element, black.element],
      setup: (): Setup => ({ kind: "watch", white: white.value, black: black.value }),
    },
  ].map((one) => {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "kind";
    label.append(radio, one.text);
    const details = document.createElement("div");
    details.className = "details";
    details.append(...one.rows);
    radio.addEventListener("change", () => choose(one.kind));
    element.append(label, details);
    return { ...one, radio, details };
  });

  function choose(kind: string): void {
    for (const one of kinds) {
      one.radio.checked = one.kind === kind;
      one.details.hidden = one.kind !== kind;
    }
  }

  const actions = document.createElement("div");
  actions.className = "actions";
  actions.append(
    button("Start", () => {
      const chosen = kinds.find((one) => one.radio.checked);
      if (chosen) start(chosen.setup());
    }),
    button("Back", back),
  );
  /** What the licence of the pieces asks for (D-16). */
  const credit = document.createElement("p");
  credit.className = "credit";
  credit.textContent = "Pieces: Cburnett and others, CC BY-SA 3.0";
  element.append(actions, credit);

  return {
    element,
    open(current) {
      choose(current.kind);
      if (current.kind === "bot") {
        bot.choose(current.bot);
        colour.choose(current.colour);
      }
      if (current.kind === "watch") {
        white.choose(current.white);
        black.choose(current.black);
      }
      element.hidden = false;
    },
    close() {
      element.hidden = true;
    },
  };
}
