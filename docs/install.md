# Install, update, remove

The skill is a folder of plain files. To install it, copy the folder to where your tool looks for skills. Then run the setup, so that your agent uses it without being told.

## Install

**Let your agent do it.** Paste this:

```text
Install the autodev skill for me globally: copy the whole skills/autodev folder from https://github.com/Jeycob/autodev into this tool's user-level skills directory and confirm that SKILL.md, references/ and scripts/ are there. Then run node scripts/setup.mjs from the installed folder and tell me which instruction files it changed.
```

**Or use the [skills CLI](https://github.com/vercel-labs/skills)** (Node 22.20 or newer):

```bash
npx skills add Jeycob/autodev -g
```

Then tell your agent: `Run the autodev setup`. Leave out `-g` to install the skill only for the current project. For a whole team, see [Share it in a repository](setup.md#share-it-in-a-repository).

Start a new chat afterwards. Chats that are already open do not see the skill.

## The setup

`setup.mjs` adds one block to the user-level instructions of each tool it finds. The block says:

- **Default:** use `autodev` for development and server work. Your own words and the project's instructions come first.
- **Small chats:** send long output to a file and let a subagent read many files or images. This applies to every chat.
- **Full chats:** [replace a chat](long-chats.md#how-a-chat-is-replaced) that has grown too large.
- **Updates:** `autodev` may [update its own files](#updates).

It gives no permission to merge, deploy or spend money. You [add those yourself](setup.md#your-rules).

| Command | What it does |
|---|---|
| `node <installed skill>/scripts/setup.mjs` | Writes the block for every tool on this computer |
| The same with `--project` | Writes it into the current project instead |
| The same with `--check` | Changes nothing, says what is missing |
| The same with `--remove` | Takes the block out |

| Tool | File |
|---|---|
| Claude Code | `~/.claude/CLAUDE.md` |
| Codex | `~/.codex/AGENTS.md`, or `AGENTS.override.md` if you use it |
| OpenCode | `~/.config/opencode/AGENTS.md` if it exists. Otherwise OpenCode reads the Claude Code file. |
| Gemini CLI | `~/.gemini/GEMINI.md` |
| Any other | Use `--project`, or paste the block that the script prints when it finds no tool |

Only the text between the two markers of the block is ever changed. To keep just some of the rules, copy them outside the markers and run `--remove`.

## Updates

At the start of a task, at most once a week, `autodev` compares itself with this repository and installs the newest version that is at least a day old. The running task keeps the version it started with. The report links to the changes.

It does not update a copy that you have edited or one that is committed to a repository. It never touches your instruction files.

> [!IMPORTANT]
> An update brings new instructions for your agent without a review by you. To prevent that, set the environment variable `AUTODEV_UPDATE=off`, or delete the update line from the block. Running the setup again brings the line back.

- **Update now:** `node <installed skill>/scripts/update.mjs --force`
- **Update without the setup:** install again.

## Remove

1. Run `node <installed skill>/scripts/setup.mjs --remove`.
2. Delete the `autodev` folder from your tool's skills directory.
3. Delete what you used of these: the three `autodev-*.md` [worker files](../agents/README.md), the folders `~/.cache/autodev` and `~/.cache/autodev-guides`, and the [watcher](usage-limits.md#the-watcher) with the folder `~/.autodev`.

## Problems

| What you see | What to do |
|---|---|
| The skill is not listed | Restart the tool. Check that `SKILL.md` lies directly in a folder named `autodev`. |
| The agent does not use it by itself | Run `setup.mjs --check` and start a new chat, or write "use autodev". |
| `the autodev markers are damaged` | A marker in the named file is missing or doubled. Delete the rest of the block by hand and run the setup again. |
| `this copy differs from every published version` | A file was edited. Keep your version, or install again to replace it. |
| A full chat is not replaced | See [where it works](long-chats.md#where-it-works). |
| It stops at approval prompts | See [Approval prompts](setup.md#approval-prompts). |
