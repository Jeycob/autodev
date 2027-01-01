# Plans with usage limits

Subscriptions such as Claude Pro and Max, or the ChatGPT plans for Codex, meter usage in windows: one allowance for about five hours and one for the week. `autodev` treats that allowance like a budget. You do not have to set anything.

## What it does

`autodev` compares the used share of the weekly allowance with the share of the week that has passed. With 62 % used after 40 % of the week, the week is 22 points ahead.

| When | What `autodev` does |
|---|---|
| All the time | Commits every finished item and keeps the next step in `STATUS.md`, so a limit stop costs at most the step in progress. |
| About 85 % of a window is used | Starts nothing large and goes on in small, committed steps until the limit stops it. The tool can then continue the same chat by itself. |
| The limit has reset | Reads the usage numbers first. Then it continues from the next step without asking, and repeats nothing that is done. |
| The week is more than 10 points ahead | Saves: only the required items, one worker at a time, and the cheapest model for every build whose plan is exact, in smaller pieces. The report names what it left out. |
| The week is more than 25 points ahead | Finishes the item in progress and pauses until the week has caught up. |
| Less than a tenth of the weekly allowance is left | Pauses the same way, until the weekly reset. The last tenth is left to you. |
| You have just made a request | Never pauses it. A small one is finished, and a large one gets its first item done before the pause. |
| It has no usage numbers | Counts limit stops. After the second one within 24 hours it pauses the same way until 24 hours after the first. |
| The tool offers more usage for money | Declines. It never buys usage credits, a higher plan or a faster mode without a budget. |

The size of a chat matters as much as the pace, because every step pays for the whole chat again. [Long chats](long-chats.md) explains how `autodev` keeps them small.

The pause is for long work that carries on without you. Work that is small enough for one worker is always finished.

It saves on the number of items, not on their quality. Decisions, architecture and the judgment of a UI stay on the strong model, and every check still runs.

The model looks for the usage numbers in the tool (a usage command, a status line, the records of its own session) and in your project instructions. If it finds none, it does not guess. The lines (85 % of a window, 10 and 25 points, two stops a day, the last tenth) are defaults chosen by judgment, not measured.

## Change the defaults

This line states what `autodev` does anyway:

```markdown
- Usage limits: continue after a reset. Pause after two limit stops in 24 hours. Leave 10 % of the week unused.
```

Put it into the `AGENTS.md` or `CLAUDE.md` in your project only to change it, for example `Usage limits: do not continue after a reset`.

## Continue after a pause or after the computer was off

The tool's own continuation only picks up a turn that the limit cut off. Three cases remain: a pause that `autodev` makes to save the week, a weekly limit, and a computer that was off. For those you can set up a watcher: one repeating task that looks every four hours, and after the next start of the app, whether unfinished work is waiting. Say "set up the autodev watcher". Then give the task the same permission mode as your chats (Scheduled, the task, Edit) and press Run now once. `autodev` cannot do these two steps for you.

An empty check costs the start of one chat. The watcher is new in January 2027 and has not been through a real limit or a shutdown yet. Details: [watcher.md](../skills/autodev/references/watcher.md).

Without a watcher, `autodev` may plan a single run, and that one can stop at permission prompts. [What to check](setup.md#run-without-prompts).

In a request, a deadline or "spend it" lifts the pacing. "Stop at the end of the window" or "do not continue" means that it does not continue after a reset.

## What the tools do

As of December 2026:

| Tool | Where the numbers are | After the limit resets |
|---|---|---|
| Claude Code in a terminal | `/usage`. A custom status line receives `rate_limits.five_hour` and `rate_limits.seven_day`, each with `used_percentage` and `resets_at`. | Since v2.1.234 an interactive session can wait and continue the interrupted task. `/rate-limit-options` starts or cancels the wait, and the setting `autoContinueAtUsageLimit` controls whether it starts by itself. |
| Claude Code Desktop | The usage ring. | The session-limit card has the checkbox "Auto-continue when limits reset". When it is checked, the app retries the interrupted turn in the same chat. In the one case we saw (1 January 2027) the app had it on by default. The app log does not show whether it also works when the app was closed at the reset. |
| Claude projects | Not passed to the agent. A thread can read them from the records of its own session: `rate_limit_event` entries carry the used share of the window and of the week (seen on 1 January 2027). | A thread waits and continues by itself. We saw this five times, in Auto mode, once six seconds after the app was started more than five hours after the reset. "Continue threads automatically when usage limits reset" in the project settings turns that off. |
| Codex | `/status` and the usage dashboard. | No automatic continuation that we know of, so send "continue". If the account holds credits, Codex can use them once the included limit is reached. |

On Claude plans the window and the week are shared by all models, and the work Claude Code does to wrap up after a window's limit counts toward the week. Resuming a long conversation after a long break reads all of it again, which can take a large share of a window. That is why `autodev` keeps the main chat small and continues from a summary when the tool offers one.

Sources: the Claude Code documentation on [usage limits](https://code.claude.com/docs/en/errors#youve-hit-your-session-limit), [waiting for a reset](https://code.claude.com/docs/en/interactive-mode#wait-for-a-usage-limit-to-reset), [the status line](https://code.claude.com/docs/en/statusline#rate-limit-usage) and [projects](https://code.claude.com/docs/en/claude-projects#usage-limit-reached), and the [Codex pricing page](https://learn.chatgpt.com/docs/pricing).
