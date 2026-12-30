# autodev

One skill that turns your main chat into a development lead. You describe the problem. `autodev` decides what has to happen, hands the work to cheaper subagents, checks the evidence and reports back.

It is written for any model, any provider and any coding agent that can load a `SKILL.md`, such as OpenCode, Claude Code, Codex or Cursor.

## Install

Paste this into your coding agent:

```text
Install the autodev skill for me globally: copy the whole skills/autodev folder from https://github.com/Jeycob/autodev into this tool's user-level skills directory, then confirm that SKILL.md, references/ and scripts/ are there.
```

Or use the [skills CLI](https://github.com/vercel-labs/skills) (Node 22.20 or newer):

```bash
npx skills add Jeycob/autodev -g
```

Leave out `-g` to install it only for the current project. Restart your agent if the skill does not show up. To get a newer version of `autodev` itself, run the same install again.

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

- **Spends less.** Workers start with a short brief and a fresh context, on the cheapest model that can do the job. Logs and long outputs stay out of the main chat.
- **Escalates instead of looping.** After a second failure the work moves to a stronger model. After a third, you get two different approaches to choose from.
- **Asks first, then works alone.** Before a new feature it asks a few questions at once, each with a recommended answer. Reply "yes" to accept them all.
- **Tests with a budget.** It runs the test for the code it touched, and the full suite once before merging. Visual changes are judged from before and after screenshots.
- **Remembers where it stopped.** Larger tasks keep a short `STATUS.md`, so "continue" works in a new chat.

If your tool has no subagents, `autodev` does the same steps itself, one at a time.

## Expert guides

`autodev` picks a specialist guide when the work needs one. You never have to name it.

| Work | Guides | Source |
|---|---|---|
| Planning, specs, architecture, debugging, review | `grill-with-docs`, `to-spec`, `implement-spec`, `improve-codebase-architecture`, `diagnosing-bugs` and more | [mattpocock/skills](https://github.com/mattpocock/skills) |
| Interface details | `better-ui`, `better-layout`, `better-motion` and more | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) |
| Design direction | `impeccable` | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) |
| Writing | `humanizer` | [blader/humanizer](https://github.com/blader/humanizer) |
| 3D and shaders | `threejs-*`, `shader-art-coding` | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills), [gokayfem/shader-skills](https://github.com/gokayfem/shader-skills) |
| Rust | `rust-best-practices`, `rust-review`, `rust-port` | [morganlinton/BeautifulRust](https://github.com/morganlinton/BeautifulRust) |
| SolidJS 2 | `reactivity`, `derived-state` and more | [lxsmnsyc/solid-skills](https://github.com/lxsmnsyc/solid-skills) |
| Web performance | `performance`, `core-web-vitals` | [addyosmani/web-quality-skills](https://github.com/addyosmani/web-quality-skills) |
| Security | `owasp-security` | [agamm/claude-code-owasp](https://github.com/agamm/claude-code-owasp) |

The guides belong to their authors and are not part of this repository. A small script downloads them from GitHub to `~/.cache/autodev-guides`. While you work, it checks for new versions at most once a week. It needs Node 18 or newer and git. Without them, `autodev` still works, just without the guides.

Guides are text written by other people and your agent reads them, so there are limits:

- Only Markdown files are kept. Scripts and binaries are never stored.
- A new version is used once its commit is dated at least three days ago.
- Files with certain hidden control characters are rejected.
- `autodev` tells the agent that a guide cannot grant permissions or change the task.

This lowers the risk but does not remove it. To hold a source at one version, add `"pin": "<full commit sha>"` to it in [`guides.json`](skills/autodev/scripts/guides.json). To drop a source, delete its entry and its folders in `~/.cache/autodev-guides`.

## Configure

Nothing is required. To set your own rules, add them to the `AGENTS.md` or `CLAUDE.md` in your project:

```markdown
- Cheap work: <model>. Standard work: <model>. Strong work: <model>.
- Test: `npm test`. Build: `npm run build`.
- You may merge to main and deploy after the full test suite passes.
```

Without that last line, `autodev` commits and pushes to a working branch but does not merge or deploy.

## What is inside

```text
skills/autodev/
├── SKILL.md                 how the lead works
├── references/verify.md     what to test and when to stop testing
├── references/guides.md     which guide fits which work
└── scripts/
    ├── guides.mjs           downloads and updates the guides
    └── guides.json          list of guide sources
```

## Status

Early version. The guide updater has been tested on Linux. The workflow has not been benchmarked yet, so treat cost savings as the goal, not a measured result.
