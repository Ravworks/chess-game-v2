# Decisions

What has been settled, newest first, in at most 4 lines each. Record a choice only if
someone could reasonably have chosen differently and it is costly to change, or if it
is a preference of the human. Do not reopen one unless its "Reconsider if" happened.
Replace an outdated one instead of adding to it, because Git keeps the old version.

Put the part it is about in brackets, or "all" if every worker must know it. Number them
D-1, D-2 and so on, in this form:

- **D-N (part)** What we do. Why: the reason. Not: the alternative, and what it costs.
  Reconsider if: what would change our mind.

## Settled

- **D-19 (screen)** The sounds are made in the browser, as plain tones: a capture higher
  and louder than a move, and a soft tick for every button. Why: the human chose Tones.
  Not: chimes, or wood, made or recorded, which the human heard. Reconsider if: asked.
- **D-18 (screen)** Pieces glide softly in 0.28 s, and a taken piece fades meanwhile. Why:
  the human chose this, as "Soft". Not: a quicker slide or a lift with a shadow, which the
  human tried. Reconsider if: the human asks for it.
- **D-17 (screen)** The board is Sand: squares #f1e9d8 and #c3ab85, last move #bfd8e8 and
  #85aec6, other marks as before. Why: the human chose it from seven. Not: sage, walnut,
  slate, stone, sea or plum, which the human saw. Reconsider if: the human asks for it.
- **D-16 (screen)** The pieces are the Classic set by Cburnett and others: `standard.svg`
  from the package cm-chessboard, CC BY-SA 3.0, with credit. Why: the human chose it. Not:
  our own drawings or icon sets, which the human saw. Reconsider if: the human asks for it.
- **D-15 (screen)** A right-click, or a tap in arrows mode, shows arrows from the pieces of
  both sides that guard the square. Why: the human asked for it. Not: one side only, or
  arrows that stay once another square or an arrow is chosen.
- **D-14 (screen)** Guarded squares are shown as a tint, split in two for a square of both.
  Why: the human chose this. Not: corner triangles or frames, which the human saw.
  Reconsider if: the human asks for it.
- **D-13 (rules)** "Squares" marks only the squares a side guards: where it could take,
  also with a pinned piece or in check. Why: the human chose this. Not: also the moves
  that cannot take, such as a pawn's step. Reconsider if: the human asks for it.
- **D-12 (screen)** Bot against bot starts at Normal, 1 second per move, and Slow (2 s)
  and Fast (0.4 s) stay. Why: the human tried them and chose this. Not: another start
  speed or other values. Reconsider if: the human asks for it.
- **D-11 (bots)** A bot's move may now and then take more than 1 second, if moves are
  generally clearly below it. Why: the human accepts this. Not: every move within 1
  second, which needs a weaker Planner or a faster search. Reconsider if: the human waits.
- **D-10 (screen)** A bot's options are a list with a bar for each score, 5 long, and the
  best 3 are numbered on the board. Why: the human chose this. Not: a plain list, or only
  one of the two. Reconsider if: the human wants a longer list, which then scrolls.
- **D-9 (all)** `scripts/verify` stops a check after 3 minutes, and the test of random
  games plays 50 while building and 1,000 on GitHub. Why: the human asked for it. Not:
  all 1,000 every time. Reconsider if: the human asks for it.
- **D-8 (screen)** Legal moves are marked with dots, and a ring around a piece that can be
  taken. Both squares of the last move are coloured. Why: the human chose this. Not: tinted
  squares or corner marks, which the human saw. Reconsider if: the human asks for it.
- **D-7 (all)** Whatever a check can judge is checked in `scripts/verify`. The human only
  judges look, feel, and whether a bot is easy to follow. Why: the human's time is for
  what only they can judge. Not: asking them to test whether something works.
- **D-6 (screen)** Plain TypeScript and the browser's own elements, with pieces as SVG.
  Why: one board and a few panels need no more. Not: a framework such as React, which
  adds weight and rules to learn. Reconsider if: keeping the panels up to date gets messy.
- **D-5 (tools)** Vite builds one HTML file, Vitest tests without a screen, Playwright
  tests in a browser, and Biome checks the code style. Why: common, fast and free. Not:
  our own build scripts. Reconsider if: the page no longer fits in one file of 16 MB.
- **D-4 (hosting)** The game is a private claude.ai artifact, always at the same link.
  Why: no service to set up. Not: GitHub Pages or another host, which needs setting up.
  Reconsider if: the limits under "Constraints" in the spec block something we need.
- **D-3 (rules)** From milestone 2, the rules come from the library chess.js. Why: the
  exceptions are easy to get wrong, and its licence (BSD) is free to use. Not: chessops,
  whose GPL licence asks more of us. Reconsider if: a bot needs more than 1 second per
  move, and our own rules would fix that. The human set this condition.
- **D-2 (bots)** Bots are simple and explainable, and show a few top options with scores.
  Why: the human wants to follow their logic. Not: strong bots, or a sentence of
  explanation. Reconsider if: the human asks for it.
- **D-1 (all)** The human decides the board colours and piece style, how pieces move, the
  sounds, and the pace of bot against bot. Workers pick something plain until they show
  the human options, in milestone 6 at the latest, and choose smaller details themselves.
