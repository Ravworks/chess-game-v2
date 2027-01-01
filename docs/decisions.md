# Decisions

What has been settled, newest first, in at most 4 lines each. Record a choice only if
someone could reasonably have chosen differently and it is costly to change, or if it
is a preference of the human. Do not reopen one unless its "Reconsider if" happened.
Replace an outdated one instead of adding to it, because Git keeps the old version.

Put the part it is about in brackets, or "all" if every worker must know it. Number them
D-1, D-2 and so on, in this form:

- **D-N (rules)** We use an existing library for the rules of the game. Why: the
  exceptions are hard to get right. Not: our own code, which is slower to build.
  Reconsider if: the library is too slow.

