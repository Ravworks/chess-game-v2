import { createMatch, type Match, type Opponent, seeded } from "../game/index.ts";
import { settings } from "../settings.ts";
import { createBoard } from "./board.ts";
import "./screen.css";
import { createPanel, numbered, type PanelStyle } from "./panel.ts";
import { createSounds, type Sound } from "./sounds.ts";
import { OPPONENTS, statusText } from "./status.ts";

/** What a move sounds like: the most important thing that happened. */
function soundOf({ game, last }: Match): Sound {
  if (game.ending) return "end";
  if (game.check) return "check";
  return last?.capture ? "capture" : "move";
}

/** "?seed=" in the address repeats a game, which the browser tests use. */
function seed(): number {
  const given = new URLSearchParams(location.search).get("seed");
  return given === null ? Math.floor(Math.random() * 2 ** 32) : Number(given);
}

export function showScreen(parent: HTMLElement): void {
  parent.style.background = settings.colors.background;
  parent.style.setProperty("--board-margin", `${settings.boardMarginPx}px`);
  parent.style.color = settings.colors.text;
  parent.style.setProperty("--chosen", settings.colors.chosenSquare);
  parent.style.setProperty("--on-chosen", settings.colors.pieceOutline);
  parent.style.setProperty("--score-bar", settings.colors.scoreBar);

  const status = document.createElement("p");
  status.className = "status";
  status.setAttribute("role", "status");
  const button = (text: string) => {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = text;
    return element;
  };
  const again = button("New game");

  const sounds = createSounds();
  // Before the board hears of the click or tap, so that its move can be heard.
  for (const type of ["pointerdown", "pointerup", "keydown"]) {
    document.addEventListener(type, () => sounds.unlock(), { capture: true });
  }

  const opponents = document.createElement("div");
  opponents.className = "opponents";
  opponents.setAttribute("role", "group");
  opponents.setAttribute("aria-label", "Opponent");
  const choices = (Object.keys(OPPONENTS) as Opponent[]).map((opponent) => {
    const element = button(OPPONENTS[opponent]);
    element.addEventListener("click", () => {
      // The one already chosen does nothing, so that no game is lost by accident.
      if (match.state.opponent !== opponent) match.start(opponent);
    });
    opponents.append(element);
    return { opponent, element };
  });

  const panel = createPanel();
  // To try the looks of the options. It goes away when the human has chosen one.
  let style: PanelStyle = settings.panelStyle;
  const look = document.createElement("select");
  look.setAttribute("aria-label", "Look of the options");
  for (const [value, name] of [
    ["list", "Look: list"],
    ["bars", "Look: bars"],
    ["board", "Look: numbers on board"],
  ] as const) {
    look.add(new Option(name, value, false, value === style));
  }
  look.addEventListener("change", () => {
    style = look.value as PanelStyle;
    show(match.state);
  });
  const show = (state: Match) => {
    const thinking = state.thinking ? state.opponent : undefined;
    status.textContent = statusText(state.game, thinking);
    // Once a move is made, during the game and after it.
    again.hidden = !state.last;
    for (const { opponent, element } of choices) {
      element.setAttribute("aria-pressed", `${opponent === state.opponent}`);
    }
    panel.show(state, style);
    board.number(style === "board" ? numbered(state) : new Map());
  };

  const match = createMatch({
    opponent: "random",
    random: seeded(seed()),
    pauseMs: settings.botPauseMs,
    changed: (state, change) => {
      if (change === "new") board.reset();
      if (change !== "thinking") board.show(state.game, state.last);
      show(state);
      if (change === "player" || change === "bot") sounds.play(soundOf(state));
    },
  });
  const board = createBoard(match.play, match.yourTurn);
  again.addEventListener("click", () => match.start());
  show(match.state);

  const controls = document.createElement("div");
  controls.className = "controls";
  controls.append(look, again);
  const game = document.createElement("main");
  game.className = "game";
  game.append(status, board.element, opponents, panel.element, controls);
  parent.append(game);
}
