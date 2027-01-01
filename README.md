# autodev

One skill that turns your main chat into a development lead. You describe the problem. `autodev` decides what has to happen, hands the work to cheaper subagents, checks the evidence and reports back.

It is written for any model, any provider and any coding agent that can load a `SKILL.md`, such as OpenCode, Claude Code, Codex or Cursor. It needs no setup.

## Install

Paste this into your coding agent:

```text
Install the autodev skill for me globally: copy the whole skills/autodev folder from https://github.com/Jeycob/autodev into this tool's user-level skills directory and confirm that SKILL.md, references/ and scripts/ are there. Then run node scripts/setup.mjs from the installed folder and tell me which instruction files it changed.
```

Or use the [skills CLI](https://github.com/vercel-labs/skills) (Node 22.20 or newer):

```bash
npx skills add Jeycob/autodev -g
```

The CLI only copies files. To finish, tell your agent: `Run the autodev setup`.

The setup adds one short block to the user-level instructions of the tools it finds: Claude Code, Codex, OpenCode and Gemini CLI. With it, your agent uses `autodev` for development work without being told, keeps every chat small, and replaces a chat that has grown too large with a new one by itself. [What it writes and how to turn it off](docs/setup.md#standing-instructions-for-every-project).

Leave out `-g` to install it only for the current project. Restart your agent if the skill does not show up. To get a newer version, run the same install again.

## Use

Call the skill and say what you want:

```text
/autodev Add dark mode to the settings screen
/autodev The export button does nothing in Safari. Find out why, do not fix it yet
/autodev continue
```

Some tools have no slash commands for skills. There, write "use autodev" and your request.

## What it does

```mermaid
flowchart LR
  A[Your request] --> B[Clarify and split]
  B --> C[Cheap: search, logs, tests]
  B --> D[Standard: build one slice]
  B --> E[Strong: hard bugs, architecture]
  C & D & E --> F{Evidence holds?}
  F -- yes --> G[Report]
  F -- no --> B
```

### It works alone

- It asks its questions once, before a new feature, each with a recommended answer. Reply "yes" to accept them all. After that it does not come back with requests to confirm, review or test. It decides, checks its own work and lists its decisions in the final report.
- After a second failure the work moves to a stronger model. After a third, it switches to a different approach on its own and tells you which one.
- Every finished item is a commit on a working branch, pushed if the project has a remote. Larger tasks keep a short `STATUS.md`, so "continue" works in a new chat.

### It aims to spend less

- Workers start with a short brief and a fresh context, on the cheapest model that can do the job. Once the plan names the files, the functions and the affected places, the cheapest model builds and mechanical checks judge the result.
- A small job goes to one worker. Logs and long output stay out of the main chat, and every context has a size limit, because each step pays for the whole context again.
- It runs the test for the code it touched, and the full suite once before merging. A script runs every check quietly and skips one that already passed on the same tree.
- It uses a paid service only within a budget you gave. On a plan with usage limits it continues after the reset and slows down when the week's allowance is going too fast.

### It looks after the code

- The strong model names the files, the functions, the code to reuse and everything the change affects, in about 12 lines. A cheaper worker writes the code and simplifies its own diff once.
- For planning, UI, architecture, debugging and security it reads an expert guide and carries out the advice. You get the improved screen or code, not a list of suggestions.
- A script inspects each change for large files that keep growing, copied blocks and tests that read source code as text. Visual changes are judged from before and after screenshots.

If your tool has no subagents, `autodev` does the same steps itself, one at a time.

## Settings

Nothing else is required. To set your own rules, add any of these lines to the `AGENTS.md` or `CLAUDE.md` in your project:

```markdown
- Cheap work: <model>. Standard work: <model>. Strong work: <model>.
- Test: `npm test`. Build: `npm run build`.
- You may merge to main and deploy after the full test suite passes.
- Budget for paid services: <amount> per task.
```

Without the merge line, `autodev` pushes a working branch and opens a pull request, but does not merge or deploy. Without a budget it uses nothing that costs money. Deleting data, rewriting Git history, irreversible migrations and permission changes always need your own words. [Set up a project](docs/setup.md) has the details.

## Evidence

Five trials and two reading tests. Each result is one or a few runs with Claude models, so read them as examples, not as a benchmark. The token figures leave out the lead's own tokens.

| Trial | What happened | Keep in mind |
|---|---|---|
| [1. A small app from scratch](evidence/README.md#trial-1-a-small-app-from-scratch) | `autodev` and a single strong agent both passed 32 of 32 acceptance checks. The first version split the job among four workers and used 3.6 times the tokens, so a small job now goes to one worker. | One app, one run per version. |
| [2. A feature in a large codebase](evidence/README.md#trial-2-a-feature-in-a-large-codebase) | A strong agent, a mid-priced agent and `autodev` all passed 23 of 23 checks. Priced at the models' list prices, the tokens their workers used come to 100, 46 and 34. | Most of the saving came from the cheaper model, not from the skill. |
| [3. Cleaner code](evidence/README.md#trial-3-cleaner-code) | With rules for the shape of the code, two dialogs shared their logic instead of copying it. The next change took 67,000 tokens on average instead of 78,000. | The rules were learned on this same feature. |
| [4. The cheapest model as builder](evidence/README.md#trial-4-the-cheapest-model-as-builder) | From an exact plan, the cheapest model passed the same 23 checks at roughly one eighth of the cost of the mid-priced model. | It was slower and wrote over a third more code. |
| [5. Questions, commits and usage limits](evidence/README.md#trial-5-questions-commits-and-usage-limits) | No run stopped in the middle to ask. Reports that end with a request fell from 3 of 4 to 0 of 2. Runs in which the cheapest model committed its work rose from 0 of 10 to 10 of 10. | Small tasks, and usage numbers from a script. |
| [Two reading tests](evidence/README.md#a-reading-test-when-does-it-ask) | The cheapest model read the skill and chose the lead's next step. With the old text it stopped to ask in 5 of 9 situations, with the current text in none. | Reading a rule is not the same as following it in real work. |

## Documentation

| Page | What is in it |
|---|---|
| [Set up a project](docs/setup.md) | Your own rules, `autodev` as the default in a repository, what it does without asking, your tool's own approval prompts |
| [Plans with usage limits](docs/usage-limits.md) | What it does near a limit and after a reset, how it paces the week, what each tool does |
| [Expert guides](docs/guides.md) | Which guides it reads, where they come from, how to pin or drop a source |
| [Slim workers](agents/README.md) | Worker types with file and shell tools only, for Claude Code and OpenCode 2 |
| [Evidence](evidence/README.md) | The trials in full, with their limits |
| [Try it yourself](trials/README.md) | A small project with traps and a check the lead never sees |

## Inside the skill

```text
skills/autodev/
├── SKILL.md                 how the lead works
├── references/code.md       shape, reuse, simplification and speed of code
├── references/verify.md     what to test and when to stop testing
├── references/guides.md     which guide fits which work
└── scripts/
    ├── check.mjs            runs a check quietly, skips one that already passed
    ├── health.mjs           finds growing large files, copies and brittle tests in a change
    ├── setup.mjs            adds the standing instructions to your tools, removes it again
    ├── guides.mjs           downloads and updates the guides
    └── guides.json          list of guide sources
```

## Status

Early version. The guide updater and the workflow have been tested on Linux, with Claude models only. OpenCode 2.4.2 lists the skill from a project's `.claude/skills/` and from the user-level `~/.config/opencode/skills/`, but no full task has been run there yet. The rules to ask once and to pace a plan's usage limits have run on small tasks with simulated usage numbers (trial 5), not yet on long work or through a real limit stop. Treat lower cost as the goal, not a proven result.

## License

MIT. See [LICENSE](LICENSE).
