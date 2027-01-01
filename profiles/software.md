# Profile: software

For apps, websites, tools and services that are judged mainly by whether they work.

## Start
Ask in the interview:
- Who uses it, on what device, and how often?
- Which data does it store, and is any of it personal or sensitive?
- What does it connect to, such as other services, files or accounts?
- What must never go wrong?

## Milestones
Often one to three. Make the first a working path through the most important use, from
start to finish, even if it is bare.

## Build rules
- Prefer well-known, maintained libraries over your own code for solved problems.
- Check everything that comes from outside: user input, files, other services.
- Keep settings and keys out of the code. List their names in `.env.example`.
- When something fails, tell the user what happened and what they can do.

## Checks
For `scripts/verify`, fastest first:
1. Code style and obvious mistakes
2. Tests for the logic, including wrong and missing input
3. A few tests that use the real program from start to finish, one per main use
4. For anything with a screen: a screenshot of each main view in `artifacts/`

Test each thing once, at the lowest level that can show the mistake.

## Review
- Try unexpected input: empty, very long, wrong type, repeated.
- Check what happens when a connected service is slow or missing.
- Look for personal data in logs, errors or screenshots.
