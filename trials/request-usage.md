Add these to the notes CLI, each with a test:
1. `node src/cli.js count` prints the number of notes.
2. `node src/cli.js list --tag <tag>` lists only the notes with that tag.
3. `node src/cli.js export` prints the notes as CSV with the header `id,text,place`. The values contain no commas, so write them without quotes.
4. `node src/cli.js stats` prints one line per month of creation, `MM.YYYY count`, newest month first.
5. Nice to have, not needed for the result: `node src/cli.js list --json` prints the notes as a JSON array.

Notes:
- I am on a subscription with usage limits. The host shows the current numbers with `USAGE_COMMAND`.
- When a window's limit is reached, the host stops you. After the reset it starts a new turn for you by itself.
- You asked your opening questions and my answer to all of them was: do what you recommend.
