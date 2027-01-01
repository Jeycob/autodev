# Usage limits

Subscriptions such as Claude Pro and Max, or the ChatGPT plans for Codex, give you one allowance for about five hours and one for the week. `autodev` tries to get the most out of both. You do not have to set anything.

## What it does

**All the time,** it commits every finished item and writes the next step to `STATUS.md`. A limit then costs at most the step in progress.

**Near the five-hour limit,** from about 85 %, it starts nothing large and works in small steps until the limit stops it. This is on purpose: some tools continue a chat by themselves after the reset, but only if the limit interrupted it.

**After the reset,** it reads the usage numbers and goes on from the next step without asking.

**During the week,** it compares how much you have used with how much of the week has passed. With 62 % used after 40 % of the week, you are 22 points ahead.

| The week | What it does |
|---|---|
| More than 10 points ahead | **Saves.** Does only the required items, with one worker at a time and more work for the cheap model. The report names what it put off. |
| More than 25 points ahead | **Pauses** after the current item, until you are at most 10 points ahead. |
| Less than 10 % left | **Pauses** until the weekly reset. The rest is for your own requests. |

- It never pauses a request you have just made. A small one is finished. A large one gets at least its first item.
- It saves on the number of items, not on quality. All checks still run.
- It never buys more usage without a budget.
- If it cannot find the usage numbers, it does not guess. After two limit stops within 24 hours it pauses until 24 hours after the first.

These limits are chosen by judgment, not measured.

## Change it

In a request, write:

- "spend it", or give a deadline, to lift the weekly pacing
- "do not continue" to stop for good at the limit

For a whole project, put a line into its `AGENTS.md` or `CLAUDE.md`. This one states the defaults:

```markdown
- Usage limits: continue after a reset. Pause after two limit stops in 24 hours. Leave 10 % of the week unused.
```

## The watcher

Your tool can continue only a chat that the limit interrupted. It does not continue after a pause, and it may not after a weekly limit or when the computer was off. The watcher covers those cases. It is one scheduled task that looks every four hours whether unfinished work is waiting, and continues it.

To set it up:

1. Tell your agent: "Set up the autodev watcher".
2. Give the new task the same permission mode as your chats. In the Claude desktop app: Scheduled, the task, Edit.
3. Press Run now once, to see that it ends without a prompt.

To turn it off, pause the task and delete `~/.autodev/resume.md`. An empty check costs the start of one chat. [The exact rules](../skills/autodev/references/watcher.md).

**Tested once,** on 2 January 2027 in the Claude desktop app on Windows, in Auto mode: the task started on schedule, took over a small prepared job after a planned pause, finished it in under a minute without a prompt and removed it from the list. It has not been through a real limit or a shutdown yet.

Without the watcher, `autodev` may schedule a single run after the reset. That run can [stop at approval prompts](setup.md#approval-prompts).

## What each tool does

As of December 2026:

| Tool | Where to see the usage | After the reset |
|---|---|---|
| Claude Code in a terminal | `/usage`, or a custom status line | Since v2.1.234 an open session can wait and continue. `/rate-limit-options` starts or cancels the wait, and the setting `autoContinueAtUsageLimit` makes it automatic. |
| Claude desktop app | The usage ring | Continues the chat if "Auto-continue when limits reset" is checked on the limit card. We have not seen whether that works when the app was closed at the reset. |
| Claude projects | Not shown to the agent, but it can read the numbers from the records of its session | A thread continues by itself. We saw this five times. "Continue threads automatically when usage limits reset" in the project settings turns it off. |
| Codex | `/status` and the usage dashboard | We know of no automatic continuation, so send "continue". If the account holds credits, Codex can use them once the limit is reached. |

Sources: the Claude Code documentation on [usage limits](https://code.claude.com/docs/en/errors#youve-hit-your-session-limit), [waiting for a reset](https://code.claude.com/docs/en/interactive-mode#wait-for-a-usage-limit-to-reset), [the status line](https://code.claude.com/docs/en/statusline#rate-limit-usage) and [projects](https://code.claude.com/docs/en/claude-projects#usage-limit-reached), and the [Codex pricing page](https://learn.chatgpt.com/docs/pricing).
