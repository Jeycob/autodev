# Settings

`autodev` needs no settings. This page is for when you want to change what it does in one project.

## Your rules

Add any of these lines to the `AGENTS.md` or `CLAUDE.md` in your project:

```markdown
- Cheap work: <model>. Standard work: <model>. Strong work: <model>.
- Test: `npm test`. Build: `npm run build`.
- You may merge to main and deploy after the full test suite passes.
- Budget for paid services: <amount> per task.
- Usage limits: do not continue after a reset.
```

| Without a line about | `autodev` |
|---|---|
| Models | Chooses them from those your tool offers. If there is no choice, it uses the main chat's model for everything. |
| Merging and deploying | Pushes a working branch and opens a pull request. The report says that it is ready to merge. |
| Budget | Uses nothing that costs extra money. |
| Usage limits | Continues after a reset and [spreads the work over the week](usage-limits.md). |

Deleting data, rewriting Git history, irreversible migrations and permission changes [always need your own words](how-it-works.md#when-it-asks-and-when-it-does-not).

## Approval prompts

`autodev` does not ask, but the tool it runs in may. Only you can change that. As of December 2026:

| Tool | What stops the prompts |
|---|---|
| Claude Code | List routine commands under `permissions.allow` in `.claude/settings.json`, for example `"Bash(npm run *)"`. Or start a session with `claude --permission-mode acceptEdits` (file edits without prompts) or `claude --permission-mode auto` (a classifier reviews each action). |
| OpenCode 2 | Edits and commands are allowed by default. If yours asks more often, look at `permissions` in `opencode.json`. |
| Codex | `codex --sandbox workspace-write --ask-for-approval never`, or the same two settings in `config.toml`: `approval_policy = "never"` and `sandbox_mode = "workspace-write"`. |

Each tool also has a mode that skips every check. Use it only in a container or a virtual machine.

**Scheduled runs have their own permission mode.** In the Claude desktop app, a run that `autodev` had scheduled started in the default mode, although its chat ran in Auto, and it stopped at ordinary commands. If `autodev` tells you that it has scheduled a run, check the mode of that task. The [watcher](usage-limits.md#the-watcher) needs this only once.

## Share it in a repository

To give everyone who works in a repository the same lead, commit the skill. From the repository root:

```bash
npx skills add Jeycob/autodev -a claude-code --copy -y
```

This puts it into `.claude/skills/autodev/`, where Claude Code and OpenCode both look. Run the command again to update it.

Then put this at the top of `AGENTS.md`, followed by your own rules:

```markdown
These instructions are for the main chat. A subagent follows only its packet.

For every request to build, fix, improve or investigate something, load the `autodev` skill first and work as the lead. If another skill conflicts with it on scope, delegation, waiting, questions to the user or the number of tests, `autodev` wins. The user's instructions always take precedence.
```

Claude Code reads `CLAUDE.md` instead. Create it with the single line `@AGENTS.md`.

You can also commit the [slim workers](../agents/README.md), which start cheaper because they have fewer tools.
