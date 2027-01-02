# autodev

**A skill that makes your coding agent work like a development lead.** You say what you want. The agent plans it, gives the work to cheaper models, checks the result and reports back with evidence.

An ordinary long chat does everything itself: it reads, writes and tests on an expensive model, and pays for its whole history at every step. With `autodev` the main chat only decides and checks. Other agents do the work in short, fresh contexts.

- **It works alone.** Questions come once, at the start. After that you get progress, not prompts.
- **It spends with care.** Each job goes to the cheapest model that can do it.
- **It shows proof.** "Done" comes with a test, a measurement or a screenshot.

It works with any model and with any tool that can load a `SKILL.md`, such as Claude Code, Codex, OpenCode or Cursor. So far it has been tested with Claude models only.

## Install

Paste this into your coding agent:

```text
Install the autodev skill for me globally: copy the whole skills/autodev folder from https://github.com/Jeycob/autodev into this tool's user-level skills directory and confirm that SKILL.md, references/ and scripts/ are there. Then run node scripts/setup.mjs from the installed folder and tell me which instruction files it changed.
```

The last step adds a short block to your tool's instructions, so that your agent uses `autodev` for development work without being told and may update the skill once a week. [What the block says, and how to remove it](docs/install.md#the-setup).

## Use

Open a new chat and write what you want:

| You write | You get |
|---|---|
| Add dark mode to the settings screen | The finished feature, with screenshots |
| The export button does nothing in Safari. Find out why, do not fix it yet | The cause, the evidence and a proposed fix. The code stays as it is. |
| Update the spec, do nothing yet | A saved spec and a three-sentence summary |
| Continue | The next open item, also in a new chat |

Without the setup, start the request with "use autodev".

## How it works

```mermaid
flowchart LR
  A[Your request] --> B[Lead<br/>asks once, plans,<br/>splits the work]
  B --> C[Cheap, standard or<br/>strong model<br/>does one piece]
  C --> D{Evidence<br/>holds?}
  D -- no --> B
  D -- yes, more to do --> B
  D -- yes, all done --> E[Report]
```

1. **The lead** is your main chat. It works out what "done" means, asks what it must, and lists all the items.
2. **Workers** are subagents. Each gets a short brief with a step limit. A cheap model searches and runs checks, a mid-priced one builds, and the strongest one decides the hard questions.
3. **The lead checks** the evidence, commits the piece, shows it to you and sends the next one.
4. **The report** says what works, what the lead decided for you and what it could not check.

It does not merge, deploy, spend money or delete data unless you have allowed it.

[How it works](docs/how-it-works.md) has the whole story: what happens when, what it does if something fails, and where each rule is written.

## Documentation

| If you want to | Read |
|---|---|
| Understand what it does and when | [How it works](docs/how-it-works.md) |
| Install, update or remove it, or fix a problem | [Install, update, remove](docs/install.md) |
| Choose models, allow merging, set a budget, stop approval prompts | [Settings](docs/setup.md) |
| Know what happens when a chat gets too long | [Long chats](docs/long-chats.md) |
| Use it on a subscription with usage limits | [Usage limits](docs/usage-limits.md) |
| See which expert guides it reads | [Expert guides](docs/guides.md) |
| Give workers fewer tools, so that they start cheaper | [Slim workers](agents/README.md) |
| See the measurements | [Evidence](evidence/README.md) |
| Compare it with similar tools | [Similar tools](docs/similar-tools.md) |
| Test it, or test your own change of the rules | [Try it yourself](trials/README.md) |

## Does it help?

Partly shown, on a few runs with Claude models:

- In a large codebase, one strong agent, one mid-priced agent and `autodev` all passed the same 23 checks. The tokens their workers used cost 100, 46 and 34 in relative terms. Most of that saving comes from the cheaper model, not from the skill, and the lead's own tokens are not counted.
- With the lead counted, `autodev` cost as much as a strong model alone on a task that fits one context, and over twice as much as a mid-priced model alone. All of them passed all 59 checks. For one well-described job, use a mid-priced model directly.
- On a small app, a single strong agent did just as well and used fewer tokens.
- In the trials it never stopped in the middle to ask.

This is an early version. Its behavior on long work, and over a real usage limit, is not measured yet. [All trials and their limits](evidence/README.md).

## License

MIT. See [LICENSE](LICENSE).
