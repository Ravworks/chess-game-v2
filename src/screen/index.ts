import {
  createMatch,
  gameOf,
  lastMove,
  type Match,
  type Setup,
  seeded,
} from "../game/index.ts";
import { settings } from "../settings.ts";
import { createBoard } from "./board.ts";
import "./screen.css";
import { createPanel, numbered } from "./panel.ts";
import { createSounds, type Sound } from "./sounds.ts";
import { OPPONENTS, type Opponent, statusText } from "./status.ts";

/** What a move sounds like: the most important thing that happened. */
function soundOf(match: Match): Sound {
  const game = gameOf(match);
  if (game.ending) return "end";
  if (game.check) return "check";
  return lastMove(match)?.capture ? "capture" : "move";
}

/** "?seed=" in the address repeats a game, which the browser tests use. */
function seed(): number {
  const given = new URLSearchParams(location.search).get("seed");
  return given === null ? Math.floor(Math.random() * 2 ** 32) : Number(given);
}

const setupFor = (opponent: Opponent): Setup =>
  opponent === "self" ? { kind: "self" } : { kind: "bot", bot: opponent, colour: "w" };

const opponentOf = ({ setup }: Match): Opponent =>
  setup.kind === "bot" ? setup.bot : "self";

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
      if (opponentOf(match.state) !== opponent) match.start(setupFor(opponent));
    });
    opponents.append(element);
    return { opponent, element };
  });

  const panel = createPanel();
  const show = (state: Match) => {
    const thinking = state.thinking ? opponentOf(state) : undefined;
    status.textContent = statusText(gameOf(state), thinking);
    // Once a move is made, during the game and after it.
    again.hidden = !state.history.length;
    for (const { opponent, element } of choices) {
      element.setAttribute("aria-pressed", `${opponent === opponentOf(state)}`);
    }
    panel.show(state);
    board.number(numbered(state));
  };

  const match = createMatch({
    setup: setupFor("random"),
    random: seeded(seed()),
    pauseMs: settings.botPauseMs,
    paceMs: settings.botPauseMs,
    changed: (state, change) => {
      if (change === "new" || change === "undo") board.reset(state.you ?? "w");
      if (change !== "thinking" && change !== "waiting") {
        board.show(gameOf(state), lastMove(state), change !== "undo");
      }
      show(state);
      if (change === "player" || change === "bot") sounds.play(soundOf(state));
    },
  });
  const board = createBoard(match.play, match.yourTurn);
  again.addEventListener("click", () => match.start());
  show(match.state);

  const controls = document.createElement("div");
  controls.className = "controls";
  controls.append(again);
  const game = document.createElement("main");
  game.className = "game";
  game.append(status, board.element, opponents, panel.element, controls);
  parent.append(game);
}
