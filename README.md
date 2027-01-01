# autodev

**One skill that turns your main chat into a development lead.** You describe the problem. `autodev` decides what has to happen, hands the work to cheaper subagents, checks the evidence and reports back.

- **Works alone.** It asks once at the start, then decides, checks its own work and reports at the end.
- **Spends less.** Each job goes to the cheapest model that can do it, in a short, fresh context.
- **Stays small.** A chat that has grown too large saves its state and continues in a new one.
- **Proves it.** Nothing counts as done without a test, a measurement or a screenshot.

It works with any model, any provider and any coding agent that can load a `SKILL.md`, such as Claude Code, Codex, OpenCode or Cursor.

[Install](#install) · [Use](#use) · [How it works](#how-it-works) · [Settings](#settings) · [Evidence](#evidence) · [Documentation](#documentation)

## Install

Paste this into your coding agent:

```text
Install the autodev skill for me globally: copy the whole skills/autodev folder from https://github.com/Jeycob/autodev into this tool's user-level skills directory and confirm that SKILL.md, references/ and scripts/ are there. Then run node scripts/setup.mjs from the installed folder and tell me which instruction files it changed.
```

Or run `npx skills add Jeycob/autodev -g` and then tell your agent: `Run the autodev setup`.

The setup adds one short block to your tool's user-level instructions. From then on your agent uses `autodev` for development work without being told, replaces chats that have grown too large, and updates the skill once a week. [What it writes, and how to turn it off](docs/install.md#the-setup).

## Use

Say what you want. After the setup you do not have to name the skill:

| You write | You get |
|---|---|
| Add dark mode to the settings screen | The finished feature, with before and after screenshots |
| The export button does nothing in Safari. Find out why, do not fix it yet | The cause, the evidence and a proposed fix. The code stays as it is. |
| Update the spec, do nothing yet | A saved spec and a summary in three sentences |
| Continue | The next open item from `STATUS.md`, also in a new chat |

To call it yourself, write `/autodev` or "use autodev" before the request.

## How it works

```mermaid
flowchart LR
  A[Your request] --> B[Lead:<br/>clarify, decide, split]
  B --> C[Cheap model:<br/>search, logs, tests,<br/>exact builds]
  B --> D[Standard model:<br/>one slice of a feature]
  B --> E[Strong model:<br/>hard bugs, architecture]
  C & D & E --> F{Evidence holds?}
  F -- yes --> G[Report]
  F -- no --> B
```

**It works alone**

- It asks its questions once, before a new feature, each with a recommended answer. Reply "yes" to accept them all. Its later decisions are listed in the final report.
- After a second failure the work moves to a stronger model. After a third, it switches to a different approach on its own.
- Every finished item is a commit on a working branch, pushed if the project has a remote.
- It shows the whole list of items from the start: done, running, still to come, and blocked with the reason. A blocked item does not stop the others.
- After each finished part it refreshes a preview and shows a screenshot or a short list of changes. It does not wait for your reaction.

**It spends less**

- A worker gets a brief of at most 40 lines with a step limit and returns at most 20. A small job goes to one worker.
- The cheapest model searches, runs checks and builds small changes from an exact plan. A mid-priced one builds the rest, and the strongest decides and reviews. For an open request such as "improve the graphics", the best model you have looks for the weak spots and sets the direction first, and judges the result at the end.
- It runs the test for the code it touched, and the full suite once before merging. A script skips a check that already passed on the same tree.
- On a plan with usage limits it continues after the reset and [slows down](docs/usage-limits.md) when the week's allowance is going too fast.

**It keeps chats small**

- Logs, long output and series of screenshots stay with the workers, because every step pays for the whole chat again.
- Past its limit, a chat saves the state to `STATUS.md` and [hands over to a new one](docs/long-chats.md), where the tool allows it. Otherwise it compacts.

**It looks after the code**

- A worker is told what to reuse and what else the change affects, and simplifies its own diff once.
- For planning, UI, architecture, debugging and security it reads an [expert guide](docs/guides.md) and carries out the advice.
- A script inspects each change for large files that keep growing, copied blocks and tests that read source code as text.

If your tool has no subagents, `autodev` does the same steps itself, one at a time.

## Settings

Nothing is required. To set your own rules, add any of these lines to the `AGENTS.md` or `CLAUDE.md` in your project:

```markdown
- Cheap work: <model>. Standard work: <model>. Strong work: <model>.
- Test: `npm test`. Build: `npm run build`.
- You may merge to main and deploy after the full test suite passes.
- Budget for paid services: <amount> per task.
```

| Without your line | `autodev` |
|---|---|
| Merging and deploying | pushes a working branch and opens a pull request, but does not merge or deploy |
| Budget | uses nothing that costs money |
| Deleting data, rewriting Git history, irreversible migrations, permission changes | always needs your own words |

[Set up a project](docs/setup.md) has the details.

## Evidence

Six trials and two reading tests. Each result is one or a few runs with Claude models, so read them as examples, not as a benchmark. The token figures leave out the lead's own tokens.

| Trial | What happened | Keep in mind |
|---|---|---|
| [1. A small app from scratch](evidence/README.md#trial-1-a-small-app-from-scratch) | `autodev` and a single strong agent both passed 32 of 32 acceptance checks. The first version split the job among four workers and used 3.6 times the tokens, so a small job now goes to one worker. | One app, one run per version. |
| [2. A feature in a large codebase](evidence/README.md#trial-2-a-feature-in-a-large-codebase) | A strong agent, a mid-priced agent and `autodev` all passed 23 of 23 checks. Priced at the models' list prices, the tokens their workers used come to 100, 46 and 34. | Most of the saving came from the cheaper model, not from the skill. |
| [3. Cleaner code](evidence/README.md#trial-3-cleaner-code) | With rules for the shape of the code, two dialogs shared their logic instead of copying it. The next change took 67,000 tokens on average instead of 78,000. | The rules were learned on this same feature. |
| [4. The cheapest model as builder](evidence/README.md#trial-4-the-cheapest-model-as-builder) | From an exact plan, the cheapest model passed the same 23 checks at roughly one eighth of the cost of the mid-priced model. | It was slower and wrote over a third more code. |
| [5. Questions, commits and usage limits](evidence/README.md#trial-5-questions-commits-and-usage-limits) | No run stopped in the middle to ask. Reports that end with a request fell from 3 of 4 to 0 of 2. Runs in which the cheapest model committed its work rose from 0 of 10 to 10 of 10. | Small tasks, and usage numbers from a script. |
| [6. Which tier for which job](evidence/README.md#trial-6-which-tier-for-which-job) | A port of four functions: the cheapest model finished two in 18 minutes for 0.08 USD, the mid-priced one all four in under 6 minutes for about 0.75 USD. In a comparison of two programs the cheapest model found 8 of 13 gaps. | One run each. Larger builds and audits now stay on the mid-priced model. |
| [Two reading tests](evidence/README.md#a-reading-test-when-does-it-ask) | The cheapest model read the skill and chose the lead's next step. With the old text it stopped to ask in 5 of 9 situations, with the current text in none. | Reading a rule is not the same as following it in real work. |

## Documentation

| Page | What is in it |
|---|---|
| [Install, update, remove](docs/install.md) | Both ways to install, what the setup writes, how updates work, what to do when something fails |
| [Set up a project](docs/setup.md) | Your own rules, `autodev` as the default in a repository, what it does without asking, your tool's own approval prompts |
| [Long chats](docs/long-chats.md) | Why long chats cost so much, how a full chat is replaced, what each tool allows |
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
    ├── update.mjs           updates the installed skill from GitHub once a week
    ├── setup.mjs            adds the standing instructions to your tools, removes it again
    ├── guides.mjs           downloads and updates the guides
    └── guides.json          list of guide sources
```

## Status

Early version. The workflow has been tested with Claude models only, on Linux and partly on Windows. The setup and the self-update passed their tests on Windows, the guide updater on Linux. OpenCode 2.4.2 lists the skill from a project's `.claude/skills/` and from the user-level `~/.config/opencode/skills/`, but no full task has been run there yet. The rules to ask once and to pace a plan's usage limits have run on small tasks with simulated usage numbers (trial 5), not yet on long work or through a real limit stop. Treat lower cost as the goal, not a proven result.

## License

MIT. See [LICENSE](LICENSE).
