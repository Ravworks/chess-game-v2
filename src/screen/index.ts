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
import type { Style } from "./highlights.ts";
import { createMoves } from "./moves.ts";
import { createPanel, numbered } from "./panel.ts";
import { createReplay, type View } from "./replay.ts";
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

/** The browser's storage, which can be missing, full or blocked. */
const storage = {
  read(): string | null {
    try {
      return localStorage.getItem("chess");
    } catch {
      return null;
    }
  },
  write(text: string): void {
    try {
      localStorage.setItem("chess", text);
    } catch {
      // The last game is then only kept while the page is open.
    }
  },
};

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
  const moves = createMoves((step) => replay.go(step));
  const show = (state: Match) => {
    const game = gameOf(state);
    const thinking = state.thinking ? botFor(state, game.turn) : null;
    const watching = state.setup.kind === "watch";
    status.textContent = statusText(
      game,
      thinking ?? undefined,
      watching && state.paused,
    );
    watch.hidden = !watching || !setup.element.hidden;
    play.textContent = state.paused ? "Play" : "Pause";
    play.disabled = Boolean(game.ending);
    undo.disabled = !match.canUndo();
    last.disabled = !match.lastGame();
    moves.show(state);
    panel.show(state);
    board.number(numbered(state));
  };

  const match = createMatch({
    setup: { kind: "bot", bot: "random", colour: "w" },
    random: seeded(seed()),
    pauseMs: settings.botPauseMs,
    paceMs: settings.speeds[1].ms,
    store: storage,
    changed: (state, change) => {
      if (change === "new" || change === "undo") board.reset(state.you ?? "w");
      if (change !== "thinking" && change !== "waiting") {
        board.show(gameOf(state), lastMove(state), change !== "undo");
      }
      show(state);
      if (change === "player" || change === "bot") sounds.play(soundOf(state));
    },
  });
  const board = createBoard(match.play, () => !replay.active && match.yourTurn());

  /** Whether leaving the replay leaves the bots paused, as they were. */
  let pausedBefore = false;
  function showReplay({ record, step, match: view, forward }: View): void {
    const game = gameOf(view);
    status.textContent =
      step === record.history.length && game.ending
        ? statusText(game)
        : `Replay: step ${step} of ${record.history.length}`;
    moves.show(record, step);
    panel.show(view, true);
    board.show(game, lastMove(view), forward);
    board.number(numbered(view, true));
    if (forward) sounds.play(soundOf(view));
  }
  const replay = createReplay(board.element, showReplay, () => {
    controls.hidden = false;
    const { state } = match;
    board.reset(state.you ?? "w");
    board.show(gameOf(state), lastMove(state), false);
    if (!pausedBefore) match.resume();
    show(match.state);
  });
  const last = button("Replay", () => {
    const record = match.lastGame();
    if (!record) return;
    pausedBefore = match.state.paused;
    // The current game waits, and stays as it is.
    match.pause();
    controls.hidden = true;
    watch.hidden = true;
    board.reset(record.you ?? "w");
    replay.open(record);
  });

  // Off, then each of the three styles in turn, until the human has chosen one.
  const styles: readonly (Style | null)[] = [null, "tint", "corners", "frames"];
  let style = 0;
  const squares = button("Squares", () => {
    style = (style + 1) % styles.length;
    showStyle();
  });
  const named = document.createElement("small");
  squares.append(named);
  function showStyle(): void {
    const chosen = styles[style] ?? null;
    named.textContent = chosen ?? "off";
    squares.setAttribute("aria-pressed", `${chosen !== null}`);
    board.highlight(chosen);
  }
  showStyle();

  const draw = button("Arrows", () => {
    const on = draw.getAttribute("aria-pressed") !== "true";
    draw.setAttribute("aria-pressed", `${on}`);
    board.drawArrows(on);
  });
  draw.setAttribute("aria-pressed", "false");

  const setup = createSetup(
    (chosen) => {
      closeSetup();
      match.start(chosen);
    },
    () => {
      closeSetup();
      if (!wasPaused) match.resume();
      show(match.state);
    },
  );
  /** Whether "Back" leaves the bots paused, as they were. */
  let wasPaused = false;
  const open = button("New game", () => {
    wasPaused = match.state.paused;
    // Bots wait, and the game stays as it is, until "Start" or "Back".
    match.pause();
    // Lets go of a piece that was picked up.
    const { state } = match;
    board.reset(state.you ?? "w");
    board.show(gameOf(state), lastMove(state), false);
    setup.open(state.setup);
    panel.element.hidden = true;
    controls.hidden = true;
    watch.hidden = true;
  });
  const undo = button("Undo", () => match.undo());
  const restart = button("Restart", () => match.start());

  const controls = document.createElement("div");
  controls.className = "controls";
  controls.append(open, undo, restart, last);

  // Only between two bots: pause, and how fast they play.
  const play = button("Pause", () =>
    match.state.paused ? match.resume() : match.pause(),
  );
  const speeds = document.createElement("div");
  speeds.className = "speeds";
  speeds.setAttribute("role", "group");
  speeds.setAttribute("aria-label", "Speed");
  const pace = (chosen: string) => {
    for (const one of speeds.children) {
      one.setAttribute("aria-pressed", `${one.textContent === chosen}`);
    }
  };
  speeds.append(
    ...settings.speeds.map(({ name, ms }) =>
      button(name, () => {
        match.pace(ms);
        pace(name);
      }),
    ),
  );
  pace(settings.speeds[1].name);
  const watch = document.createElement("div");
  watch.className = "watch";
  watch.append(play, speeds);

  function closeSetup(): void {
    setup.close();
    panel.element.hidden = false;
    controls.hidden = false;
  }

  const below = document.createElement("div");
  below.className = "below";
  below.append(
    moves.element,
    panel.element,
    setup.element,
    controls,
    replay.element,
    watch,
  );
  const game = document.createElement("main");
  game.className = "game";
  const top = document.createElement("div");
  top.className = "top";
  top.append(squares, status, draw);
  game.append(top, board.element, below);
  parent.append(game);
  show(match.state);
}
