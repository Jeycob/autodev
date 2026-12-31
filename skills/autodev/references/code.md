# Code

The goal is code that the next agent can change after reading little. Such code is easier for people too, and it makes every later task cheaper. The strong model decides the shape in a few lines, and a cheaper worker writes the code.

## Project map

Keep one file per repository, `docs/agents/code-map.md`, 40 lines at most. Skip it if the project instructions already hold the same facts, or if the repository is so small that a worker can read it whole.

```
Areas: directory, what it owns, entry file
Good examples: one file per kind (screen, calculation, endpoint, test) worth imitating
Shared helpers: name, path, what it does
Hot paths: code that runs per frame, per request or per row, and how to measure it
Checks: format, lint, types, one test, full suite
Traps: facts that cost someone time
```

A cheap worker writes it before the first larger change. Later workers read it instead of searching. Correct a line when it turns out wrong. Do not list what a search finds in one step.

## Shape, before the code

The lead writes this into the packet, 12 lines at most. Skip it for a change inside one function.

```
Shape:
  new or changed files, each with its one responsibility
  exported functions with inputs and outputs
  Reuse: existing helpers and patterns, with paths
  Extract: code that would otherwise exist twice, and where the shared version goes
  Affects: everything else that reacts to the same input, state, URL or data, with paths
  Delete: what the change makes unnecessary
  Speed: the hot path it touches and its limit, or "not a hot path"
```

- Ask the scout for existing code that **already does part of the job**, not for code to copy. If the change needs the same logic as an existing place, move that logic to a shared helper and use it in both. If touching the old place is risky, say so and leave it.
- Fill in **Affects** from a search, not from memory. Ask the scout for every listener, effect, route or caller that handles the same event or value, and for every way the user can enter and leave the new feature. Clean structure does not protect against a forgotten listener, and a second round for missed edges costs more than this search.
- Keep calculations separate from screen, network and storage code.
- Put new behavior in its own file when the target file is over about 500 lines. The large file gets only the few lines that connect it.
- When the change needs more than about 20 lines in such a file, the first commit moves a coherent part of the file out with behavior unchanged, and the feature follows in a second commit. `scripts/health.mjs` checks this.
- Add an abstraction only when two real uses exist now.

The worker may deviate from the shape when the code proves it wrong, and says so in one line.

## Rules for the worker

Copy these into the packet:

1. Follow the named example files and the project's formatter. Do not introduce a second style.
2. Name things after what they mean to the user or the domain. A reader should not need a comment to know what a function does. Comment only on why: a constraint, a trap, a source.
3. Handle the special case first and return, then write the main path without nesting.
4. One fact has one home: no repeated constants, types or conditions.
5. No options, parameters, layers or fallbacks for needs nobody has stated. Handle errors where something can be done about them.
6. Do not reformat or rename code outside the task.

## Simplify once

When the checks pass, the same worker reads its own diff once, while it still has the context:

- Delete what is unused, repeated or passed through without purpose. Inline helpers with one trivial use.
- Rename what is unclear. Split a function that does two things.
- Look for the same logic elsewhere in the area, and use the shared version.
- Rerun the affected checks only if something changed.

One pass only. If it finds nothing, the worker says so and stops. Fewer lines are a good sign, not the goal: never compress code into something harder to read.

## Speed

- Readable code comes first everywhere except on a hot path the user can feel: a frame, a server response, a database query, a page load, a large import.
- On a hot path, measure before and after with the same command and data, and report both numbers. Undo an optimization that shows no clear gain.
- Look for the large causes first: work repeated for the same input, a query inside a loop, sequential waiting for independent things, more data loaded than shown, objects allocated every frame, code loaded before it is needed.
- Explain an unusual fast solution in one comment with the measured gain.

## Tools instead of tokens

Formatting, unused code, types and complexity belong to the project's own tools. Run them on changed files and let them fix what they can. If the project has none, do not add one inside another task. Suggest it once, in the report.

`node scripts/health.mjs <base>` from this skill's directory checks a change without a model reading it. It fails when a file over 500 lines grew by more than 20 lines or when a block of eight lines was copied. It also points at shorter possible copies and at tests that read source code as text. The worker runs it before returning and fixes what it reports. Judge a possible copy before removing it: two places that only look alike may stay.

A file that keeps failing this check is the place for one structural improvement before the next feature there (see `guides.md`).
