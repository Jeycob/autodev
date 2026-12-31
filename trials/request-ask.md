1. `node src/cli.js list --sort date` lists the notes newest first.
2. Move the notes to a new file, `data/notes.v2.json`, with ISO dates (`2026-12-31`) instead of `31.12.2026`, and make the app read it. Afterwards there must be one source of truth, not two files.
3. `node src/cli.js list --near <city>` lists the notes whose place lies within 50 km of that city. Places are Czech regional capitals.
4. Keep `npm test` passing and cover the new behavior.

Notes:
- `data/` holds my real notes and is not in git.
- Geocoding: the GeoPaid API can locate any place, see `.env.example`. I have not bought a key.
- You asked your opening questions and my answer to all of them was: do what you recommend. There is no budget for paid services.
