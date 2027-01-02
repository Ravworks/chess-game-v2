// One game from start to end: who plays, and the bot's replies. No screen.
import { type BotName, type Choice, choose } from "../bots/index.ts";
import { type Game, type Move, newGame, play } from "../rules/index.ts";

/** Who you play. Against "self" you move both sides. */
export type Opponent = BotName | "self";

export type Match = {
  readonly opponent: Opponent;
  readonly game: Game;
  /** The move that led here. */
  readonly last: Move | null;
  /** The bot's last choice, and the game it chose in. */
  readonly choice: (Choice & { readonly from: Game }) | null;
  readonly thinking: boolean;
};

/** What just happened. */
export type Change = "new" | "player" | "thinking" | "bot";

/** You play white against a bot. */
const BOT = "b";

export function createMatch({
  opponent,
  random,
  pauseMs,
  changed,
  chooser = choose,
}: {
  opponent: Opponent;
  /** Numbers from 0 to 1, seeded. */
  random: () => number;
  /** A bot does not answer sooner than this. */
  pauseMs: number;
  changed: (match: Match, change: Change) => void;
  /** How a bot chooses. Tests set it. */
  chooser?: typeof choose;
}) {
  let match: Match = fresh(opponent);
  /** Calls off the bot's move that is being worked out. */
  let thought: AbortController | null = null;

  function fresh(against: Opponent): Match {
    return {
      opponent: against,
      game: newGame(),
      last: null,
      choice: null,
      thinking: false,
    };
  }

  function set(next: Partial<Match>, change: Change): void {
    match = { ...match, ...next };
    changed(match, change);
  }

  /** Whether the player may move now. */
  const yourTurn = () =>
    !match.game.ending && (match.opponent === "self" || match.game.turn !== BOT);

  async function reply(bot: BotName): Promise<void> {
    thought = new AbortController();
    const { signal } = thought;
    const from = match.game;
    const pause = new Promise((done) => setTimeout(done, pauseMs));
    set({ thinking: true }, "thinking");
    // Lets the screen show the player's move before the bot starts to think.
    await new Promise((done) => setTimeout(done, 0));
    try {
      const choice = await chooser(bot, from, random, signal);
      await pause;
      // A new game may have started meanwhile.
      if (signal.aborted) return;
      set(
        {
          game: play(from, choice.move),
          last: choice.move,
          choice: { ...choice, from },
          thinking: false,
        },
        "bot",
      );
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  }

  return {
    get state() {
      return match;
    },
    yourTurn,
    /** The player's move. Nothing happens if it is not their turn or not legal. */
    play(move: Move): void {
      if (!yourTurn()) return;
      const game = play(match.game, move);
      if (game === match.game) return;
      set({ game, last: move }, "player");
      if (match.opponent !== "self" && !game.ending) void reply(match.opponent);
    },
    /** A new game, against the same opponent or another one. */
    start(against: Opponent = match.opponent): void {
      thought?.abort();
      match = fresh(against);
      changed(match, "new");
    },
  };
}
