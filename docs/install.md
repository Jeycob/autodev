# Install, update, remove

The skill is a folder of plain files. Installing it means copying that folder to where your tool looks for skills. The setup is a second, optional step that lets `autodev` work without being called by name.

## Install

**Let your agent do it.** Paste this:

```text
Install the autodev skill for me globally: copy the whole skills/autodev folder from https://github.com/Jeycob/autodev into this tool's user-level skills directory and confirm that SKILL.md, references/ and scripts/ are there. Then run node scripts/setup.mjs from the installed folder and tell me which instruction files it changed.
```

**Or use the [skills CLI](https://github.com/vercel-labs/skills)** (Node 22.20 or newer):

```bash
npx skills add Jeycob/autodev -g
```

The CLI only copies files. To finish, tell your agent: `Run the autodev setup`.

Leave out `-g` to install the skill only for the current project. To share it with everyone who works in a repository, see [Set up a project](setup.md#make-it-the-default-in-a-repository).

Restart your tool if the skill does not show up. Chats that are already open do not see it.

## The setup

`scripts/setup.mjs` writes one block into the user-level instructions of every tool it finds. The block holds four things:

| Rule | What it changes |
|---|---|
| **Default** | Development and server work starts with `autodev`, without you naming it. Your own words and the project's instructions come first. |
| **Small chats** | Long output goes to a file, and a subagent goes through many files or images. This applies to every chat, also without `autodev`. |
| **Full chats** | A chat that has grown too large is [replaced by a new one](long-chats.md#how-a-full-chat-is-replaced). |
| **Updates** | `autodev` may [update its own files](#updates) from this repository. |

Permission to merge, deploy or spend money is not part of it. [Those lines](setup.md#your-own-rules) are yours to add.

```bash
node <installed skill>/scripts/setup.mjs            # every tool found on this computer
node <installed skill>/scripts/setup.mjs --project  # the instructions of the current repository instead
node <installed skill>/scripts/setup.mjs --check    # change nothing, say what is missing
node <installed skill>/scripts/setup.mjs --remove   # take the block out again
```

| Tool | File |
|---|---|
| Claude Code | `~/.claude/CLAUDE.md` |
| Codex | `~/.codex/AGENTS.md`, or `AGENTS.override.md` if you use it |
| OpenCode | `~/.config/opencode/AGENTS.md` if it exists. Otherwise OpenCode reads the Claude Code file. |
| Gemini CLI | `~/.gemini/GEMINI.md` |
| Any other tool | Use `--project`, or paste the block that the script prints when it finds no tool |

The script changes only the text between its two markers, so the rest of the file stays yours and you can run it again at any time. To keep only some of the rules, copy them outside the markers and run `--remove`.

## Updates

With the line from the setup in your instructions, `autodev` runs `scripts/update.mjs` at the start of a task. Once a week the script compares the installed copy with the main branch of this repository and replaces it with the newest version that is at least a day old. The running chat keeps the text it has read, and the report links to the changes.

It leaves the copy alone when

- you changed a file in it,
- it is committed to a repository, where an update belongs into a commit, or
- GitHub cannot be reached. Then it tries again a day later.

An update never touches your instruction files. If the setup text has changed, the report says so, and you decide whether to run the setup again.

> [!IMPORTANT]
> An update brings new instructions for your agent without a review by you. If you do not want that, delete the line from the block or set the environment variable `AUTODEV_UPDATE=off`. Running the setup again brings the line back.

| You want to | Do this |
|---|---|
| Update now | `node <installed skill>/scripts/update.mjs --force` |
| Update without the setup | Run the install again |
| Update a copy in a repository | `npx skills add Jeycob/autodev -a claude-code --copy -y`, then commit |

## Remove

1. Run `node <installed skill>/scripts/setup.mjs --remove`.
2. Delete the `autodev` folder from your tool's skills directory.
3. If you used them, delete the three `autodev-*.md` [worker files](../agents/README.md), and the folders `~/.cache/autodev` and `~/.cache/autodev-guides`.

## When something does not work

| What you see | Why, and what to do |
|---|---|
| The skill is not listed | The tool was running during the install. Restart it. Check that `SKILL.md` lies directly in a folder named `autodev`. |
| The agent does not use it by itself | Run `setup.mjs --check`, then start a new chat. Or call it: `use autodev`. |
| `the autodev markers are damaged` | One of the two markers in the named file is missing or doubled. Delete the rest of the block by hand and run the setup again. |
| `this copy differs from every published version` | A file was edited. Keep your version, or install again to replace it. |
| A full chat is not replaced | See [what each tool allows](long-chats.md#what-each-tool-allows). |
