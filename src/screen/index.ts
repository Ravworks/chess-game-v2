import { type Game, newGame } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { createBoard } from "./board.ts";
import "./screen.css";
import { createSounds, type Sound } from "./sounds.ts";
import { statusText } from "./status.ts";

export function showScreen(parent: HTMLElement): void {
  parent.style.background = settings.colors.background;
  parent.style.setProperty("--board-margin", `${settings.boardMarginPx}px`);
  parent.style.color = settings.colors.text;

  const status = document.createElement("p");
  status.className = "status";
  status.setAttribute("role", "status");
  const again = document.createElement("button");
  again.type = "button";
  again.textContent = "New game";

  const sounds = createSounds();
  // Before the board hears of the click or tap, so that its move can be heard.
  for (const type of ["pointerdown", "pointerup", "keydown"]) {
    document.addEventListener(type, () => sounds.unlock(), { capture: true });
  }

  const show = (game: Game, sound?: Sound) => {
    status.textContent = statusText(game);
    again.hidden = !game.ending;
    if (sound) sounds.play(sound);
  };
  const board = createBoard(show);
  again.addEventListener("click", () => board.restart());
  show(newGame());

  const controls = document.createElement("div");
  controls.className = "controls";
  controls.append(again);
  const game = document.createElement("main");
  game.className = "game";
  game.append(status, board.element, controls);
  parent.append(game);
}
