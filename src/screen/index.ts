import { settings } from "../settings.ts";
import { showBoard } from "./board.ts";
import "./screen.css";

export function showScreen(parent: HTMLElement): void {
  parent.style.background = settings.colors.background;
  parent.style.setProperty("--board-margin", `${settings.boardMarginPx}px`);
  showBoard(parent);
}
