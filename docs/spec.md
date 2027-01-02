# Spec

<!-- One page that stays true for the whole project. The details of the current
     milestone are in docs/milestones/. Finished details are in the code and tests. -->

## Goal
A calm, clean chess game in the browser, where you play against bots whose thinking you
can follow. It is also a practical test of this way of working with AI agents.

## Success
Checked automatically by `scripts/verify`, so the human does not have to test it:
- Full games against every bot run to the end without a rule mistake, and so do games
  between every pair of bots.
- Every official rule has a test, especially the exceptions.
- Every bot generally moves in clearly less than 1 second, and everything a player can do works at desktop and
  phone size.

Judged by the human, who has the final say:
- The game looks good and feels calm and direct to play.
- Each bot is easy to follow, and can be explained in a few sentences.
- It is clear what worked in the workflow, and what it cost.

## Who it is for
One player who knows chess, on a desktop or a phone.

## In scope
- All official rules, including castling, en passant, promotion and every kind of draw
- Three bots, each with one clear idea. **Random** plays any legal move. **Greedy** takes
  the most valuable piece it can. **Planner** looks a few moves ahead and picks the best
  result.
- A panel with the bot's top options and their scores
- You against a bot with either colour, and bot against bot with a pace control
- Move list, undo and restart. Undo against a bot takes back its move and yours.
- Arrows you draw on the board to plan moves, by mouse or touch. They are only for
  yourself, and disappear when a move is played. A right-click on a square, or a tap in
  arrows mode, shows arrows from the pieces that guard it.
- Scrolling through a replay of the last game, also one of bot against bot
- Simple sounds, also a soft one for every button
- Keys on a computer: U undo, S squares, N new game, and Space to pause or play bots
- A button that tints the squares each side guards

## Out of scope
- Multiplayer, accounts, strong bots
- A "Careful" bot that avoids leaving its pieces where they can be taken
- Saving more games than the last one

## Constraints
- TypeScript, with Node.js to build and test. No server: everything runs in the browser.
- Hosted as a private claude.ai artifact: one HTML file with all code, styles, images and
  sounds inside. Requests to other hosts are blocked, and so are `alert`, `confirm`,
  `prompt` and downloads. Sound can only start after a click or tap.
- Browser storage can be missing. The game must then still work.
- A bot generally takes clearly less than 1 second per move, and only now and then more.
  The screen keeps responding meanwhile.
- Works on a desktop and on a phone held upright, from milestone 1.

## Parts
- `src/rules`: the position on the board, and which moves are allowed. No screen.
- `src/bots`: each bot's choice of a move, with its scored options (from milestone 3).
  No screen.
- `src/game`: one game from start to end: who plays, history, undo, replay (from
  milestone 3). No screen.
- `src/screen`: shows the state, passes on what the player does, and plays sounds.

`src/settings.ts` holds all speeds, colours and other values to tune.

## Milestones
<!-- One line each. Work out the details when you plan the milestone. -->

| # | The human can try | Done |
| :- | :- | :- |
| 1 | **Board:** all pieces in place, and any piece moves to any square, at the private link | ✓ |
| 2 | **Rules:** all official rules with turns, highlighted legal moves, check, checkmate, draws and simple sounds. You move both sides. | ✓ |
| 3 | **Bots:** play white against Random, Greedy or Planner, and see their scored options | ✓ |
| 4 | **Game setup:** start as white, black or random (black is at the bottom when you play it), or watch bot against bot with a pace control, move list, undo and restart | ✓ |
| 5 | **Planning and replay:** draw arrows, scroll through the last game, and a toggle that tints the squares you guard and, differently, those your opponent guards | ✓ |
| 6 | **Polish:** refine look, sound and animation where needed, by choosing from options | ✓ |
