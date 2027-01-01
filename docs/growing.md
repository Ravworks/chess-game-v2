# When the project grows

A task should cost what the task is worth, however large the project is. Workers
therefore read only their own part. Read this file when a limit in `scripts/verify`
fails, or when the code gets a new part. Do only what is needed now.

## Where something belongs
| If it is | It goes in |
| :- | :- |
| Something a user would notice, for the whole project | `docs/spec.md` |
| The same, for the current milestone | `docs/milestones/N.md` |
| Needed by everyone who changes any code | `AGENTS.md` |
| Needed only by someone who changes one part | `CLAUDE.md` in that part's folder |
| The reason for a choice | `docs/decisions.md` |
| Visible in the code or a test | Nowhere |

## Parts
- When a part is added, moved or removed, update the list of parts in the spec.
- Give each part of the code its own folder, with one `index` file that shows what
  others may use.
- If workers often need to read several parts for one task, the border is in the wrong
  place. Move the border instead of giving them more to read.
- Give a change that affects many parts to one worker. Dividing it costs more.

## When a limit is reached
Tidy first: remove what is finished, outdated or visible in the code. Then:

- **Spec:** move the details of a feature to `docs/specs/feature.md`, and name that
  file in the plans that need it.
- **Plan:** the milestone is too big. Split it.
- **Decisions:** move those about one part to `decisions.md` in that part's folder. Plans
  then name that file instead of the numbers.
- **AGENTS.md:** move rules about one part to that part's `CLAUDE.md`.
- **CLAUDE.md of a part:** the part may be doing too much. Consider splitting it.

Raise a limit only when the human agrees.

## More than about five parts
Move the list of parts from the spec to `docs/map.md`, with one line per part: its
folder, what it does, and where to start reading. `scripts/brief` then includes it.

## When checks get slow
Let `scripts/verify <part>` run only the tests of that part, and mark the slow checks
with `check_all`, so that they run only when everything is checked.

## A part's own `CLAUDE.md`
Usually 5 to 20 lines. Add a line when a worker made a mistake that this line would
have prevented. Do not write it in advance.
