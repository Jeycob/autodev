# Set up a project

How to give `autodev` the rules of one project. Every part of this page is optional. What applies to all your projects is in [Install, update, remove](install.md#the-setup).

## Your own rules

The [README](../README.md#settings) lists the lines you can add to the `AGENTS.md` or `CLAUDE.md` in your project. Without them:

- **Models.** `autodev` picks them itself: worker types that your tool already has, then the models it lists, and otherwise the main chat's model, with lower effort where the tool can set it.
- **Merging and deploying.** It commits, pushes to a working branch and opens a pull request, but does not merge or deploy. It does not ask about it either. The report says that the work is ready to merge.
- **Paid services.** It uses nothing that costs money.
- **Usage limits.** On a subscription it continues after a reset and paces the week. The line that changes this is in [Plans with usage limits](usage-limits.md).

## Make it the default in a repository

To have every agent that works in a repository lead with `autodev`, commit the skill together with two short files. From the repository root:

```bash
npx skills add Jeycob/autodev -a claude-code --copy -y
```

This copies the skill to `.claude/skills/autodev/`, where both Claude Code and OpenCode look, and records its version in `skills-lock.json`. Run the same command again to get a newer version.

Then put this at the top of `AGENTS.md`, followed by your own rules:

```markdown
These instructions are for the main chat. A subagent follows only its packet.

For every request to build, fix, improve or investigate something, load the `autodev` skill first and work as the lead. If another skill conflicts with it on scope, delegation, waiting, questions to the user or the number of tests, `autodev` wins. The user's instructions always take precedence.
```

Claude Code reads `CLAUDE.md` instead. Create it with the single line `@AGENTS.md`.

The [slim workers](../agents/README.md) can be committed to the repository too.

## What it does without asking

| What it needs first | Actions |
|---|---|
| Nothing | Edits, commits, pushes to a working branch, pull requests, builds, tests and previews |
| A line in your rules | Merging to the main branch and deploying |
| A budget from you | A paid service or API, a model or provider you have not set up, cloud resources, a purchase, more usage on a plan |
| Your own words | Deleting data or other people's work, rewriting Git history, irreversible migrations, permission changes |

`autodev` does not stop to ask for the last group in the middle of the work. It takes a route that can be undone, or leaves the item open and names it in the report.

It asks for a budget at the start, as one amount for the whole task, and reports what it spent. Working alone has one exception: when a cost appears later, it sends you one message with the amount and the free alternative. It does not wait for the reply and carries on with everything that is free.

"Do nothing yet" and "do not deploy" in your request override all of this.

## Run without prompts

`autodev` tells the model not to ask. The tool it runs in has approval prompts of its own, and only you can change those. As of December 2026:

| Tool | What stops the prompts |
|---|---|
| Claude Code | List routine commands under `permissions.allow` in `.claude/settings.json`, for example `"Bash(npm run *)"` and `"Bash(git commit *)"`. Project rules apply once you trust the folder. For a whole session, start with `claude --permission-mode acceptEdits` (file edits without prompts) or `claude --permission-mode auto` (a classifier reviews each action in the background). |
| OpenCode | Version 2 allows edits and shell commands by default and asks only before it reads `.env` files. If your setup asks more often, look at the rules under `permissions` in `opencode.json`. |
| Codex | `codex --sandbox workspace-write --ask-for-approval never`, or `approval_policy = "never"` with `sandbox_mode = "workspace-write"` in `config.toml`. |

**Scheduled runs have a permission mode of their own.** In the Claude desktop app, a task that `autodev` scheduled for after a usage reset started in the default mode, although the chat that planned it ran in Auto. It asked before ordinary commands, and it could not move itself to a later time without a person. When `autodev` tells you that it has scheduled a run, check the mode of that task. If the run has already started, switch its chat to Auto with the mode picker. Changing a scheduled task asked for approval even in Auto, and the chat stood still until someone answered. `autodev` therefore plans a run only as its last step, when no other work is open. In another chat, Auto mode refused to create the task at all. Seen in January 2027. A [watcher](usage-limits.md#continue-after-a-pause-or-after-the-computer-was-off) that you set up once avoids this.

Each tool also has a mode that skips every check. Use that one only in a container or a virtual machine.

## Give the workers fewer tools

A general-purpose agent starts with every tool of the session described in its context, and it can use all of them. The folder [`agents/`](../agents/) holds three worker types that get only file and shell tools: `autodev-cheap`, `autodev-standard` and `autodev-strong`, for Claude Code and for OpenCode 2. The skill needs no change: the lead uses them once the tool lists them.

In one host with many connectors, a one-step task took 37,303 tokens with a general-purpose agent and 10,578 with `autodev-cheap`, both on the cheapest model. A small build with tests took about 43,000 against about 17,700, and all four runs passed the same check. The install lines and the limits of this measurement are in [`agents/README.md`](../agents/README.md).
