import {
  botFor,
  createMatch,
  gameOf,
  lastMove,
  type Match,
  seeded,
} from "../game/index.ts";
import { settings } from "../settings.ts";
import { createBoard } from "./board.ts";
import "./screen.css";
import { button } from "./button.ts";
import { createMoves } from "./moves.ts";
import { createPanel, numbered } from "./panel.ts";
import { createSetup } from "./setup.ts";
import { createSounds, type Sound } from "./sounds.ts";
import { statusText } from "./status.ts";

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

  const sounds = createSounds();
  // Before the board hears of the click or tap, so that its move can be heard.
  for (const type of ["pointerdown", "pointerup", "keydown"]) {
    document.addEventListener(type, () => sounds.unlock(), { capture: true });
  }

  const panel = createPanel();
  const moves = createMoves();
  const show = (state: Match) => {
    const game = gameOf(state);
    const thinking = state.thinking ? botFor(state, game.turn) : null;
    status.textContent = statusText(game, thinking ?? undefined);
    undo.disabled = !match.canUndo();
    moves.show(state);
    panel.show(state);
    board.number(numbered(state));
  };

  const match = createMatch({
    setup: { kind: "bot", bot: "random", colour: "w" },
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

  const setup = createSetup(
    (chosen) => {
      closeSetup();
      match.start(chosen);
    },
    () => {
      closeSetup();
      match.resume();
    },
  );
  const open = button("New game", () => {
    // Bots wait, and the game stays as it is, until "Start" or "Back".
    match.pause();
    // Lets go of a piece that was picked up.
    const { state } = match;
    board.reset(state.you ?? "w");
    board.show(gameOf(state), lastMove(state), false);
    setup.open(state.setup);
    panel.element.hidden = true;
    controls.hidden = true;
  });
  const undo = button("Undo", () => match.undo());
  const restart = button("Restart", () => match.start());

  const controls = document.createElement("div");
  controls.className = "controls";
  controls.append(open, undo, restart);

  function closeSetup(): void {
    setup.close();
    panel.element.hidden = false;
    controls.hidden = false;
  }

  const below = document.createElement("div");
  below.className = "below";
  below.append(moves.element, panel.element, setup.element, controls);
  const game = document.createElement("main");
  game.className = "game";
  game.append(status, board.element, below);
  parent.append(game);
  show(match.state);
}
