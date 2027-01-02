// One game from start to end: who plays, the history, undo and the bots' moves.
// No screen.
import { type BotName, type Choice, choose, seeded } from "../bots/index.ts";
import { type Game, type Move, newGame, type Piece, play } from "../rules/index.ts";
import { pack, type Store, unpack } from "./saved.ts";

export type Colour = Piece["color"];

/** Who plays. Against "self" you move both sides, and "watch" is bot against bot. */
export type Setup =
  | { readonly kind: "self" }
  | { readonly kind: "bot"; readonly bot: BotName; readonly colour: Colour | "random" }
  | { readonly kind: "watch"; readonly white: BotName; readonly black: BotName };

/** One move: the game after it, and the bot's choice if a bot made it. */
export type Ply = {
  readonly move: Move;
  readonly game: Game;
  readonly choice: Choice | null;
};

export type Match = {
  readonly setup: Setup;
  /** Your colour against a bot, and null against yourself or when watching. */
  readonly you: Colour | null;
  readonly start: Game;
  /** The only record of the game. Undo shortens it. */
  readonly history: readonly Ply[];
  readonly thinking: boolean;
  /** Bots wait, and nothing can be moved. */
  readonly paused: boolean;
};

/** What just happened. "waiting" is a pause or the end of one. */
export type Change = "new" | "player" | "thinking" | "bot" | "undo" | "waiting";

export const gameOf = ({ history, start }: Match): Game => history.at(-1)?.game ?? start;

export const lastMove = ({ history }: Match): Move | null => history.at(-1)?.move ?? null;

/** Who made this move. */
const mover = (ply: Ply): Colour => (ply.game.turn === "w" ? "b" : "w");

/** The bot that plays this colour, or null if a person does. */
export function botFor({ setup, you }: Match, colour: Colour): BotName | null {
  if (setup.kind === "watch") return colour === "w" ? setup.white : setup.black;
  return setup.kind === "bot" && colour !== you ? setup.bot : null;
}

/** The latest choice a bot made, the game it chose in, and which bot it was. */
export function lastChoice(
  match: Match,
): (Choice & { from: Game; bot: BotName; colour: Colour }) | null {
  const { history, start } = match;
  for (let i = history.length - 1; i >= 0; i--) {
    const ply = history[i] as Ply;
    const colour = mover(ply);
    const bot = botFor(match, colour);
    if (ply.choice && bot) {
      return { ...ply.choice, from: history[i - 1]?.game ?? start, bot, colour };
    }
  }
  return null;
}

/** How many moves are left after an undo, or null if there is nothing to take back. */
function undone({ setup, you, history }: Match): number | null {
  if (setup.kind !== "bot") return history.length ? history.length - 1 : null;
  // Back to before your own last move, so that it is your turn again.
  for (let i = history.length - 1; i >= 0; i--) {
    if (mover(history[i] as Ply) === you) return i;
  }
  return null;
}

export function createMatch({
  setup,
  random,
  pauseMs,
  paceMs,
  changed,
  chooser = choose,
  store,
}: {
  setup: Setup;
  /** Numbers from 0 to 1, seeded. */
  random: () => number;
  /** A bot does not answer you sooner than this. */
  pauseMs: number;
  /** The same between two bots, until `pace` changes it. */
  paceMs: number;
  changed: (match: Match, change: Change) => void;
  /** How a bot chooses. Tests set it. */
  chooser?: typeof choose;
  /** Keeps the last game after the page is closed. */
  store?: Store;
}) {
  /** Calls off the bot's move that is being worked out. */
  let thought: AbortController | null = null;
  /**
   * The seed for the move a bot is working on. It is kept until the move is made, so
   * that a pause does not change what the bot does.
   */
  let seed: number | null = null;
  let pace = paceMs;
  let match: Match = fresh(setup);
  const saved = unpack(store?.read() ?? null);
  /**
   * The latest game that ended or was left. One that was being played when the page was
   * closed has been left.
   */
  let last: Match | null = saved.current ?? saved.last;

  /** Writes down both games. A game that has ended is the last one at once. */
  function keep(): void {
    const moved = match.history.length > 0;
    if (moved && gameOf(match).ending) last = match;
    store?.write(pack({ current: moved ? match : null, last }));
  }

  function fresh(next: Setup): Match {
    let you: Colour | null = null;
    if (next.kind === "bot") {
      you = next.colour === "random" ? (random() < 0.5 ? "w" : "b") : next.colour;
    }
    return {
      setup: next,
      you,
      start: newGame(),
      history: [],
      thinking: false,
      paused: false,
    };
  }

  function set(next: Partial<Match>, change: Change): void {
    match = { ...match, ...next };
    if (next.history) keep();
    changed(match, change);
  }

  function callOff(): void {
    thought?.abort();
    thought = null;
  }

  /** Whether the player may move now. */
  function yourTurn(): boolean {
    const game = gameOf(match);
    return !game.ending && !match.paused && !botFor(match, game.turn);
  }

  /** Lets a bot move, if it is a bot's turn. */
  function go(): void {
    const game = gameOf(match);
    if (match.paused || thought || game.ending) return;
    const bot = botFor(match, game.turn);
    if (bot) void reply(bot);
  }

  async function reply(bot: BotName): Promise<void> {
    const controller = new AbortController();
    thought = controller;
    const { signal } = controller;
    const from = gameOf(match);
    seed ??= Math.floor(random() * 2 ** 32);
    const own = seeded(seed);
    const wait = match.setup.kind === "watch" ? pace : pauseMs;
    const pause = new Promise((done) => setTimeout(done, wait));
    set({ thinking: true }, "thinking");
    // Lets the screen show the last move before the bot starts to think.
    await new Promise((done) => setTimeout(done, 0));
    try {
      const choice = await chooser(bot, from, own, signal);
      await pause;
      // The game may have changed meanwhile.
      if (signal.aborted) return;
      thought = null;
      seed = null;
      const ply = { move: choice.move, game: play(from, choice.move), choice };
      set({ history: [...match.history, ply], thinking: false }, "bot");
      go();
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  }

  return {
    get state() {
      return match;
    },
    yourTurn,
    /** The last game, to look at. Null while there is none. */
    lastGame: (): Match | null => last && { ...last, thinking: false, paused: false },
    canUndo: () => undone(match) !== null,
    /** The player's move. Nothing happens if it is not their turn or not legal. */
    play(move: Move): void {
      if (!yourTurn()) return;
      const before = gameOf(match);
      const game = play(before, move);
      if (game === before) return;
      set({ history: [...match.history, { move, game, choice: null }] }, "player");
      go();
    },
    /** A new game, with the same setup or another one. */
    start(next: Setup = match.setup): void {
      callOff();
      seed = null;
      if (match.history.length > 0) last = match;
      match = fresh(next);
      keep();
      changed(match, "new");
      go();
    },
    /** Against a bot, takes back your move and its answer. Watching, it also pauses. */
    undo(): void {
      const left = undone(match);
      if (left === null) return;
      callOff();
      seed = null;
      const history = match.history.slice(0, left);
      const paused = match.setup.kind === "watch" || match.paused;
      set({ history, thinking: false, paused }, "undo");
    },
    pause(): void {
      if (match.paused) return;
      callOff();
      set({ thinking: false, paused: true }, "waiting");
    },
    resume(): void {
      if (!match.paused) return;
      set({ paused: false }, "waiting");
      go();
    },
    /** How soon each move follows between two bots, from the next one on. */
    pace(ms: number): void {
      pace = ms;
    },
  };
}
