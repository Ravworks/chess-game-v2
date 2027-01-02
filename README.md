# Chess Game v2

A calm, clean chess game in the browser, where you play against bots whose thinking you
can follow. It is also a practical test of building a project with AI agents that a human
directs.

## Try it
Open [Chess](https://claude.ai/artifact/GpaQbivM4yDeamFESBPHLH), a private link, on a desktop or a
phone. You play white against Random: drag a piece, or click or tap it and then a marked
square. "New game" lets you choose a bot and your colour (white, black or random), move
both sides yourself, or watch two bots with pause and three speeds. The moves are listed,
"Undo" takes a move back (against a bot, its answer too) and "Restart" starts the same
game again. A bot shows its 5 best options and their scores, and numbers the best 3 on the
board. "Squares" tints what each side guards: where it could take a piece.
"Options" offers three ways of moving and three sounds to choose from.
On a computer, U takes a move back, S shows the squares, N opens "New game" and Space
pauses or plays two bots.
To plan, drag with the right mouse button, or press "Arrows" and drag. A right-click on a
square, or a tap with "Arrows" on, shows which pieces guard it. "Replay" steps
through the last game that ended or that you left, also by dragging a slider. Moves make a sound after your first
click or tap.

Later versions replace this same artifact, so the link stays the same. To run the game
from the code instead: `scripts/setup && npm start`, and open the address it prints.

## How it is made
The work goes in milestones. For each one, an agent writes a plan, the human agrees
with it, an agent builds it and another one reviews it. Automated checks test whether it
works. The human judges how it looks and feels, and approves by merging.

Anything that comes up can become an issue. Label it `urgent` if it cannot wait for the
next milestone.

## Where things are
| | |
| :- | :- |
| `docs/spec.md` | The whole project on one page |
| `docs/vision.md` | How it should feel |
| `docs/milestones/` | The plan for the current milestone |
| `docs/decisions.md` | What has been settled, and why |
| `docs/profile.md` | How a game is built, checked and reviewed |
| `docs/growing.md` | What to do when the project gets bigger |
| `AGENTS.md` | The rules every agent follows |
| `scripts/setup` | Installs the project on a clean machine |
| `scripts/brief` | Prints what a worker needs to know for a milestone |
| `scripts/verify` | Checks that everything works |

The rules come from [chess.js](https://github.com/jhlywa/chess.js) by Jeff Hlywa, under
the BSD 2-Clause licence. Its notice is also in `index.html`, so the built page keeps it.

The pieces are by [Cburnett and others](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces/Standard),
as adapted in [cm-chessboard](https://github.com/shaack/cm-chessboard), under
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
