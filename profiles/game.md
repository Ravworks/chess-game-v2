# Profile: game

For games and other projects where the experience matters as much as whether it works.
Checks show that a build is worth playing. Only the human can say whether it is good.

## Start
Ask in the interview:
- What should it feel like to play? Which games come close, and what do you like about
  them?
- What should it not be?
- Who plays it, on what device, and how long is one session?

Create `docs/vision.md`, in at most 30 lines: the feeling in one or two sentences,
3 to 5 principles that settle disagreements (such as "calm over exciting"), examples
and what to take from each, and what to avoid.

## Milestones
Many small ones, each playable. Get the core right before content, menus or polish. When
the human tries one, give them one or two things to pay attention to. Ask what they felt
first, and for solutions second.

## Build rules
- **Rules without a screen.** The rules and state of the game are their own part, which
  runs without a screen. The screen shows that state and passes on what the player
  does. It never decides what is allowed.
- **Repeatable.** The same start, input and random seed give the same result.
- **One place for tuning.** Speeds, delays, colours and difficulty are in one settings
  file, with a comment for each.

## Checks
For `scripts/verify`, fastest first:
1. Code style and obvious mistakes
2. Tests for the rules, especially the exceptions
3. An automated test plays the game for a long time without a screen, by doing random
   allowed things: no crashes, no impossible states, and the game never gets stuck
4. A few tests on the real screen, one per thing a player can do
5. Screenshots of the main moments in `artifacts/`

Test a rule without the screen, and not again on the screen.

## Review
- Compare the screenshots with `docs/vision.md`: readable, consistent, fitting?
- Do what a playful or impatient player would do: click quickly, hold a key, change
  your mind halfway, do things in the wrong order.
- Do not judge whether it is fun. Put doubts about that under "Unsure about".
