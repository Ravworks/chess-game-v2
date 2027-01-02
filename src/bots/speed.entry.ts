// What the speed test runs in the browser.
import { newGame } from "../rules/index.ts";
import { choose, seeded } from "./index.ts";

export async function think(fen: string): Promise<void> {
  await choose("planner", newGame(fen), seeded(1));
}
