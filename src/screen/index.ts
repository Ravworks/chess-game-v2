import { type Game, newGame } from "../rules/index.ts";
import { settings } from "../settings.ts";
import { createBoard } from "./board.ts";
import "./screen.css";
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

  const show = (game: Game) => {
    status.textContent = statusText(game);
    again.hidden = !game.ending;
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
