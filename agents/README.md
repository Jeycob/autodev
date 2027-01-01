# Slim workers

Optional agent types for the workers of `autodev`. A general-purpose agent gets every tool of the session, and all of them are described in its context before it does anything. A worker that gets only file and shell tools starts smaller, cannot start other agents and cannot send messages.

| Type | Use it for | Model and effort in Claude Code |
|---|---|---|
| `autodev-cheap` | search, maps, logs, running checks, screenshots, mechanical edits, small builds from a plan that names the files and functions | Haiku, low |
| `autodev-standard` | one slice of a feature or fix, an audit or comparison that has to be complete | Sonnet, medium |
| `autodev-strong` | a cause that a fix has already missed, architecture, review of a risky change. It does not build | Opus, high |

The skill needs no change. When the host lists agents whose descriptions match a tier, the lead uses them ("Map tiers to models" in `SKILL.md`).

## Install

Claude Code, in a project:

```bash
mkdir -p .claude/agents
for tier in cheap standard strong; do
  curl -fsSL -o .claude/agents/autodev-$tier.md \
    https://raw.githubusercontent.com/Jeycob/autodev/main/agents/claude-code/autodev-$tier.md
done
```

Use `~/.claude/agents` instead to have them in every project. If the running session does not list the three types, start a new one.

OpenCode 2, in a project:

```bash
mkdir -p .opencode/agents
for tier in cheap standard strong; do
  curl -fsSL -o .opencode/agents/autodev-$tier.md \
    https://raw.githubusercontent.com/Jeycob/autodev/main/agents/opencode/autodev-$tier.md
done
```

OpenCode has no model aliases, so a worker runs on the model of the chat that starts it. To give a tier its own model, add a line `model: <provider>/<model>#<variant>` to its file.

## What a worker gets

- Tools to read, edit, write, search and run commands. Nothing else: no subagents, no web, no connectors.
- The same short instructions in every file: do the packet and nothing more, read in ranges, keep to the step limit, run the checks, commit only where the packet says, never push, merge or deploy, never ask and never send messages, and end with a report of at most 20 lines.
- In Claude Code, the model and effort of its tier. The lead can still set both for one launch.
- In Claude Code, no `CLAUDE.md`, because the packet carries what a worker needs. Delete the line `omitClaudeMd: true` if your project instructions hold rules that every worker must see.
- In OpenCode, no reading of `.env` files.

To give a worker one more tool, add it to the `tools` line (Claude Code) or add an `allow` rule (OpenCode).

## Measured

One Claude Code host with many connectors, 31 December 2026. The cheapest model did every run, and the tokens are the total that the host reports for a run.

| Task | General-purpose agent | `autodev-cheap` |
|---|---|---|
| Read one file and answer | 37,303 | 10,578 |
| Answer without any tool call | not measured | 6,853 |
| Add four commands with tests to the notes project of [`trials/`](../trials) and commit, two runs each | 41,897 and 44,092 | 20,536 and 14,927 |

- All four runs of the build passed the kit's check for the four commands, with five tests passing, one commit and nothing left uncommitted.
- `autodev-standard` and `autodev-strong` started on their models and took 10,435 and 10,517 tokens for the one-file task.
- Asked for its tools, the slim worker named `Read`, `Edit`, `Write`, `Bash` and the host's own tool for the report. This host has no `Glob` or `Grep` tool, and a name the host does not have is left out.
- A session that was already running did not pick up the new files. The next session listed the three types.

## Limits

- Two runs per type, so the figure for the build is rough. The host reports one total per run and does not split cached tokens, so this is not a comparison of price.
- The slim worker was not faster by the clock: 15 and 35 seconds for the build, against 16 and 22.
- The numbers come from one host with many connectors. A session with fewer tools has less to save.
- The OpenCode files were checked for format with OpenCode 2.4.2 (`opencode debug agents` lists the three types with their rules). No worker was run there, so nothing is known about their cost in OpenCode.
