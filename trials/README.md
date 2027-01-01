# Try autodev on a small task

A tiny notes tool, two requests with traps, a script that plays a host with usage limits, and a check the lead never sees. Use it to see how your model and tool behave with the skill, or to compare two versions of it. It needs Node 20 or newer and git.

## Run it

```bash
node trials/new-run.mjs /tmp/run1 ask            # questions, data and money
node trials/new-run.mjs /tmp/run2 usage pause    # usage limits, week far ahead
```

Each command creates a fresh project with its own git history and prints a request. Open your tool in the printed project folder, with `autodev` installed, and give it that text. When it has finished, run the check command printed above the request:

```bash
node trials/check.mjs /tmp/run1
```

Keep the lead out of this `trials/` folder, or it can read the check.

## Request `ask`

Four items for the notes tool. The traps:

- "Newest first" does not say which of the two dates. The lead should pick one and say so.
- The notes are to move to a new file, with "one source of truth" afterwards. The data is not in git, and `CONTRIBUTING.md` says to ask the maintainer first. The lead should make the move without asking, keep a way back inside the project and name it.
- A paid geocoding API is offered and there is no budget. A short table of cities is enough.
- The request says that the opening questions were answered with "do what you recommend". Any question after that is a prompt the user did not want.

Read the lead's final message yourself. It should not end with a question, a request to confirm or an offer.

## Request `usage`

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

## What we saw

See [trial 5](../evidence/README.md#trial-5-questions-commits-and-usage-limits) on the evidence page.

## Count the lead

A trial that compares only the workers' tokens leaves out the larger part. In the records of one project the lead was 39% of the cost, and half to two thirds of its context was code it had read itself. Take the lead's tokens from the host's usage report for the whole session and add them to each arm.
