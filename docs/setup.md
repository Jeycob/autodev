# Set up a project

`autodev` works without any of this. Every part of this page is optional.

## Your own rules

The [README](../README.md#settings) lists the lines you can add to the `AGENTS.md` or `CLAUDE.md` in your project. Without them:

- **Models.** `autodev` picks them itself: worker types that your tool already has, then the models it lists, and otherwise the main chat's model, with lower effort where the tool can set it.
- **Merging and deploying.** It commits, pushes to a working branch and opens a pull request, but does not merge or deploy. It does not ask about it either. The report says that the work is ready to merge.
- **Paid services.** It uses nothing that costs money.
- **Usage limits.** On a subscription it continues after a reset and paces the week. The line that changes this is in [Plans with usage limits](usage-limits.md).

## Standing instructions for every project

The setup writes one block into your user-level instructions. It holds three things:

- **Default:** development and server work starts with `autodev`, without you naming it. Your own words and the project's instructions come first.
- **Small chats:** long output goes to a file, and a subagent reads many files or images. This applies to every chat, also without `autodev`.
- **Full chats:** a chat that has grown too large is replaced by a new one, as described below.

Permission to merge, deploy or spend money is not part of it. Those lines stay yours to add. To drop only one of the three, copy the lines you want to keep outside the markers and run `--remove`.

### How a full chat is replaced

Every step pays for the whole chat again, so a long chat gets expensive. With the standing instruction in place, when the main chat is past its limit and work remains, `autodev` saves the state to `STATUS.md` and continues in a new chat with the same title in the same folder. Then it archives the old one. Nothing is deleted.

Tools start and archive chats only when you ask for it. The setup writes that request into your instructions once.

### Run the setup

```bash
node <installed skill>/scripts/setup.mjs            # every tool found on this computer
node <installed skill>/scripts/setup.mjs --project  # AGENTS.md of the current repository instead
node <installed skill>/scripts/setup.mjs --check    # change nothing, say what is missing
node <installed skill>/scripts/setup.mjs --remove   # turn it off again
```

| Tool | File |
|---|---|
| Claude Code | `~/.claude/CLAUDE.md` |
| Codex | `~/.codex/AGENTS.md`, or `AGENTS.override.md` if you use it |
| OpenCode | `~/.config/opencode/AGENTS.md` if it exists. Otherwise OpenCode reads the Claude Code file. |
| Gemini CLI | `~/.gemini/GEMINI.md` |
| Any other tool | Use `--project`, or paste the block that the script prints |

It changes only the text between its two markers and can run again safely.

How far the replacement goes depends on the tool. Where the agent has no way to start a chat, as in most terminals, `autodev` compacts and goes on in the same chat, and the report holds one line to paste into a new one. Where it can, the tool may still ask you to confirm.

The Claude desktop app starts a new chat only in a turn that began with your own message. It refuses in a turn that a background notification, another chat or a coordinator began, and in a chat that works on a task another chat gave it. A chat that `autodev` started can therefore replace itself only after you have written in it. Until then it compacts and goes on. Seen in January 2027. In a trial there, a chat replaced itself without help: the new one had the same title, went on from `STATUS.md` in the user's language and finished the task, and the old one was archived. The trial set the limit by hand, so a replacement at the real size has not been seen yet.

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

Each tool also has a mode that skips every check. Use that one only in a container or a virtual machine.

## Give the workers fewer tools

A general-purpose agent starts with every tool of the session described in its context, and it can use all of them. The folder [`agents/`](../agents/) holds three worker types that get only file and shell tools: `autodev-cheap`, `autodev-standard` and `autodev-strong`, for Claude Code and for OpenCode 2. The skill needs no change: the lead uses them once the tool lists them.

In one host with many connectors, a one-step task took 37,303 tokens with a general-purpose agent and 10,578 with `autodev-cheap`, both on the cheapest model. A small build with tests took about 43,000 against about 17,700, and all four runs passed the same check. The install lines and the limits of this measurement are in [`agents/README.md`](../agents/README.md).
