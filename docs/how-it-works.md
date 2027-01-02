# How it works

What `autodev` does, how it does it, and when. The skill itself is a text that your agent reads, [`SKILL.md`](../skills/autodev/SKILL.md), with a few more files that it opens when it needs them. This page explains those rules for people. If the two ever differ, the skill is right.

## Who does what

| Role | Job |
|---|---|
| **Lead** | Your main chat. Understands the request, decides, writes the briefs and checks the results. It does a request itself only if the whole of it takes about five steps. |
| **Cheap worker** | Searches code, reads logs, runs checks, takes screenshots, makes mechanical edits. Also builds small things when the plan is exact and a test can prove the result. |
| **Standard worker** | Builds most features and fixes, and does audits that have to be complete. |
| **Strong worker** | Finds causes that a fix has already missed, designs architecture, reviews risky changes. It normally does not build. |
| **Explorer** | The best model you have. Called only for open wishes, such as "improve the graphics". |

A worker does not see your chat. It gets a brief of at most 40 lines and returns at most 20, so long logs and files never reach the main chat. Every brief has a step limit. A small job goes to one worker, because each extra worker has to read the same files again. At most three work at the same time.

If your tool has no subagents, the lead does the same steps itself, one after another.

## From request to report

| When | What happens |
|---|---|
| **You send a request** | The lead decides what kind it is and what "done" means. |
| **Before the first change** | It asks everything in one message: at most five questions, each with a recommended answer. Reply "yes" to accept them all. If nothing is unclear, it asks nothing. |
| **Before the first brief** | It lists every item up to the end of the task. Larger tasks keep the list in a file, `STATUS.md`, so that another chat can take over. |
| **For each item** | It picks the cheapest suitable model, names the code to reuse and everything else the change affects, and sends the brief. |
| **A worker returns** | The lead compares the evidence with the goal, looks at the important parts of the change and commits it on a working branch. |
| **After each finished part** | You see a preview, a screenshot or a few lines on what works now. The work goes on without waiting for you. |
| **At the end** | It runs the full test suite if it is going to merge, pushes the branch and reports in at most 12 lines. |

You can write at any time. It answers and carries on.

### What kind of request is it?

| Request | It is done when |
|---|---|
| Question | You have the answer. Nothing is changed. |
| Save a spec | The file is saved and summarized. The code is not opened. |
| Investigation | You have the cause, the evidence and a proposed fix. The code is changed only if you asked for the fix too. |
| Fix | Your original steps work. |
| Feature | You can complete the whole scenario. |
| Operation, such as a deployment or a measurement | The result is confirmed on the live system. |

### Server work

A server job is divided too. A worker looks around on the server without changing anything, rehearses the change on a copy, and writes one script for the change and one for the way back. The lead reads both, saves the previous version, makes the live change itself and checks the result. A ready list of steps does not change this: the lead counts all of them together. A single question, such as how full the disk is, it answers itself.

### Open wishes

"Make it look better" could mean many things, and the result depends mostly on choosing a good direction. So the explorer goes first. It looks at the current state, names the biggest weaknesses, compares two or three directions and recommends one. A cheaper model builds it in one scene, and the explorer judges the before and after pictures. This step is skipped when you gave an exact result, or when the change is small.

## When it asks, and when it does not

| Action | What it needs from you |
|---|---|
| Edit, commit, push to a working branch, open a pull request, build, test, preview | Nothing |
| Merge to the main branch, deploy | A line in your rules, or your request |
| Spend money: a paid service, a new provider, more usage on a plan | A budget |
| Delete data or other people's work, rewrite Git history, run an irreversible migration, change permissions | Your own words |

After the opening message it does not stop to ask. It takes the option it would have recommended and lists the choice in the report. Where it needs your own words, it takes a route that can be undone or leaves the item open. The one exception is a cost that appears later: you get one message with the amount and the free alternative, and the free work continues.

"Do nothing yet" and "do not deploy" override everything here.

Your tool has approval prompts of its own. [How to stop them](setup.md#approval-prompts).

## When something goes wrong

| What happens | What it does |
|---|---|
| A result fails the check | First time: back to the worker with one precise objection. Second time: to a stronger model. Third time: a different approach. If that fails too, the item stays open with the evidence and the others continue. |
| You complain about something reported as done | The strong model finds out why the last fix did not work, before anyone changes code again. |
| An item is blocked | The list says what it waits for. Work continues on everything that does not depend on it. |
| The chat gets too long | It saves the state and [continues in a new chat](long-chats.md), or compacts. |
| A usage limit is near or reached | It commits, and [continues after the reset](usage-limits.md) if the tool allows it. |
| A live check fails after a deployment | It rolls back at once. |

## What counts as proof

- **Logic:** the test for the code that was touched, and the full suite once before merging. A check that already passed on the same code is not repeated.
- **Anything visible:** screenshots from before and after, looked at by a model that can read images. A passing test is not enough.
- **Speed:** a measurement before and after, with the same command and data.
- **Code quality:** the worker simplifies its own change once. A script then looks for large files that keep growing, copied blocks and tests that read source code as text.

New tests are written for bugs that could return and for logic, data and permissions, not for texts or appearance. What could not be checked is named in the report.

## Where the rules are

| Topic | File | When the agent reads it |
|---|---|---|
| Kinds of request, the list of items, previews | [`SKILL.md`, section 1](../skills/autodev/SKILL.md#1-classify-the-request) | Always |
| Who does the work, choice of models | [Section 2](../skills/autodev/SKILL.md#2-decide-who-does-the-work) | Always |
| What a brief contains | [Section 3](../skills/autodev/SKILL.md#3-send-a-packet) | Always |
| Accepting and rejecting results | [Section 4](../skills/autodev/SKILL.md#4-accept-or-reject-the-result) | Always |
| Waiting and keeping the chat small | [Section 5](../skills/autodev/SKILL.md#5-wait-manage-context-and-usage) | Always |
| Questions, permissions, money | [Section 6](../skills/autodev/SKILL.md#6-questions-and-permissions) | Always |
| The report | [Section 7](../skills/autodev/SKILL.md#7-report) | Always |
| Open wishes such as "make it look better" | [`open-request.md`](../skills/autodev/references/open-request.md) | Before it plans such a request |
| Replacing a full chat, several chats | [`full-chat.md`](../skills/autodev/references/full-chat.md) | When the chat is past its limit, or other agents are involved |
| Usage limits | [`limits.md`](../skills/autodev/references/limits.md) | On a plan with limits: at the start of a larger task, and at a warning or a stop |
| Structure, reuse and speed of code | [`code.md`](../skills/autodev/references/code.md) | Before it delegates a code change |
| Tests, screenshots, measurements | [`verify.md`](../skills/autodev/references/verify.md) | Before it tests or judges a result |
| Choice of an expert guide | [`guides.md`](../skills/autodev/references/guides.md) | Once per task, except for questions and small changes |
| Continuing work after a pause | [`watcher.md`](../skills/autodev/references/watcher.md) | Only if you use the watcher |

The [`scripts/`](../skills/autodev/scripts/) folder holds helpers that need Node: `check.mjs` runs a check and prints only what matters, `health.mjs` inspects a change, `guides.mjs` downloads the guides, `setup.mjs` writes the standing instructions, and `update.mjs` updates the skill. Without Node the skill still works.
