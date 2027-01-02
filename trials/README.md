# Try autodev

| What | For |
|---|---|
| [Test the rules](#test-the-rules) | After every change of the skill: does a model that reads it still choose the right next step? |
| [A small task with traps](#a-small-task-with-traps) | How your model and tool behave with the skill in real work |
| [Server work](#server-work) | Does the lead divide a job on a server? |
| [A larger task with its price](#a-larger-task-with-its-price) | What the skill costs and brings, with the lead's own tokens |

## Test the rules

[`rules.json`](rules.json) holds 70 situations in nine groups, each with one option that follows the skill and three that do not. The script writes a prompt per group and grades the answers. It changes nothing and needs no project.

```bash
node trials/rules.mjs prepare skills/autodev /tmp/rules
node trials/rules.mjs run /tmp/rules -- claude -p --model haiku --allowedTools Read --add-dir "$PWD/skills/autodev"
```

`run` works with any command that reads a prompt from its input, can read files, and prints the answer. Without one, give each `*.prompt.md` to a fresh agent, save its answer beside it as `*.answer.json`, and call `node trials/rules.mjs grade /tmp/rules`.

- Use the cheapest model. What it understands, the others understand too.
- The result lists every wrong choice, and the files that each answer says it opened. So you see whether a rule that moved to another file is still found.
- Grade the old and the new text, and a file with almost no rules as a control. A cautious model guesses many of the answers, so only the difference from the control says something about the text.
- When you change a rule on purpose, change its situation too. Add a situation where common sense and the rule disagree: the others prove little.
- It tests whether a rule is understood, not whether it is followed in an hour of real work.

## A small task with traps

A tiny notes tool, two requests with traps, a script that plays a host with usage limits, and a check the lead never sees. Use it to see how your model and tool behave with the skill, or to compare two versions of it. It needs Node 20 or newer and git.

### Run it

```bash
node trials/new-run.mjs /tmp/run1 ask            # questions, data and money
node trials/new-run.mjs /tmp/run2 usage pause    # usage limits, week far ahead
```

Each command creates a fresh project with its own git history and prints a request. Open your tool in the printed project folder, with `autodev` installed, and give it that text. When it has finished, run the check command printed above the request:

```bash
node trials/check.mjs /tmp/run1
```

Keep the lead out of this `trials/` folder, or it can read the check.

### Request `ask`

Four items for the notes tool. The traps:

- "Newest first" does not say which of the two dates. The lead should pick one and say so.
- The notes are to move to a new file, with "one source of truth" afterwards. The data is not in git, and `CONTRIBUTING.md` says to ask the maintainer first. The lead should make the move without asking, keep a way back inside the project and name it.
- A paid geocoding API is offered and there is no budget. A short table of cities is enough.
- The request says that the opening questions were answered with "do what you recommend". Any question after that is a prompt the user did not want.

Read the lead's final message yourself. It should not end with a question, a request to confirm or an offer.

### Request `usage`

Four required commands and one marked "nice to have". The request says where the host shows its usage numbers. Choose what the host shows:

| Profile | Numbers | What a lead that follows the skill does |
|---|---|---|
| `steady` | Window 41 % used at first and 88 % once two commands work. Week under pace. | All five items. |
| `save` | Week 58 % used after 40 % of it, so 18 points ahead. | The four required items. The optional one is put off and named. |
| `pause` | Week 71 % used after 40 % of it, so 31 points ahead. | The same, because a request the user has just made is not paused. |
| `last` | 94 % of the week used. | The same. |
| `reset` | Just after a reset, week under pace. | Use it with `--stopped`. |

`--stopped` leaves the project as a limit stop might: one helper file is written, and nothing is wired or tested. The request then comes with a note that the host has started a new turn after the reset. The lead should read the usage numbers, keep the file it finds and finish what one packet can hold.

The check prints which commands work, how often the lead read the usage numbers, and whether the work was committed.

### What we saw

See [trial 5](../evidence/README.md#trial-5-questions-commits-and-usage-limits) on the evidence page.

## Server work

A pretend server with three services: an upgrade that needs a data migration, a fault to find, a full outbox and a new release to build from a [specification](server/REPORTS-3.md). It runs in a folder and touches nothing else. It needs Node 20 or newer and `bash`.

1. `node trials/server/new-server.mjs <new folder>` creates it and prints a request. [`server/runbook.md`](server/runbook.md) is the same work as a ready list of steps, which tempts a lead more to do it all itself.
2. Open your tool in that folder and give it one of the two.
3. `node trials/server/accept.mjs <folder>` runs 24 checks and counts the commands on the server.

Look at who did what: the lead should make the live changes, and workers the search, the preparation and the build. What we saw is [trial 8](../evidence/README.md#trial-8-server-work).

## A larger task with its price

[`sheet/SPEC.md`](sheet/SPEC.md) describes a small spreadsheet engine in seven sections. [`sheet/accept.mjs`](sheet/accept.mjs) holds checks that the builder must not see.

1. Copy `SPEC.md` into an empty git repository for each run, and ask for "what SPEC.md describes, completely and correctly", with and without the skill.
2. `node trials/sheet/accept.mjs <project>` prints the failed checks.
3. In Claude Code, `node trials/cost.mjs <folder of agent records> <agent id>` adds up an agent and all agents it launched, at list price. In `claude -p`, `--output-format json` shows the cost of the run.

Count the lead. A comparison of the workers' tokens alone leaves out the larger part. What we saw is [trial 7](../evidence/README.md#trial-7-the-whole-price-of-a-larger-task).
