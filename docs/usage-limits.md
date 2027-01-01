# Plans with usage limits

Subscriptions such as Claude Pro and Max, or the ChatGPT plans for Codex, meter usage in windows: one allowance for about five hours and one for the week. `autodev` treats that allowance like a budget. You do not have to set anything.

## What it does

`autodev` compares the used share of the weekly allowance with the share of the week that has passed. With 62 % used after 40 % of the week, the week is 22 points ahead.

| When | What `autodev` does |
|---|---|
| All the time | Commits every finished item and keeps the next step in `STATUS.md`, so a limit stop costs at most the step in progress. |
| About 85 % of a window is used | Starts nothing large. |
| The limit has reset | Reads the usage numbers first. Then it continues from the next step without asking, and repeats nothing that is done. |
| The week is more than 10 points ahead | Saves: only the required items, one worker at a time, and the cheapest model wherever the plan is exact. The report names what it left out. |
| The week is more than 25 points ahead | Finishes the item in progress and pauses until the week has caught up. |
| Less than a tenth of the weekly allowance is left | Pauses the same way, until the weekly reset. The last tenth is left to you. |
| You have just made a request | Never pauses it. A small one is finished, and a large one gets its first item done before the pause. |
| It has no usage numbers | Counts limit stops. After the second one within 24 hours it pauses the same way until 24 hours after the first. |
| The tool offers more usage for money | Declines. It never buys usage credits, a higher plan or a faster mode without a budget. |

Three habits matter as much as the pace, because every step pays for the whole chat again:

- **One task, one chat.** A chat that a project coordinator keeps feeding with new tasks hands an unrelated one over to a new chat once it has grown past its limit.
- **At most two chats working at a time**, when `autodev` coordinates them.
- **Series of screenshots go to a worker**, which returns its verdict in words.

On one computer, two chats that ran for most of a day at about 245,000 tokens per step made about 80 % of the usage of two days, and reading their history again was half of the cost.

The pause is for long work that carries on without you. Work that is small enough for one worker is always finished.

It saves on the number of items, not on their quality. Decisions, architecture and the judgment of a UI stay on the strong model, and every check still runs.

The model knows the usage numbers only if the tool or you pass them on. The lines (85 % of a window, 10 and 25 points, two stops a day, the last tenth) are defaults chosen by judgment, not measured.

## Change the defaults

This line states what `autodev` does anyway:

```markdown
- Usage limits: continue after a reset. Pause after two limit stops in 24 hours. Leave 10 % of the week unused.
```

Put it into the `AGENTS.md` or `CLAUDE.md` in your project only to change it, for example `Usage limits: do not continue after a reset`.

In a request, a deadline or "spend it" lifts the pacing. "Stop at the end of the window" or "do not continue" means that it does not continue after a reset.

## What the tools do

As of December 2026:

| Tool | Where the numbers are | After the limit resets |
|---|---|---|
| Claude Code in a terminal | `/usage`. A custom status line receives `rate_limits.five_hour` and `rate_limits.seven_day`, each with `used_percentage` and `resets_at`. | Since v2.1.234 an interactive session can wait and continue the interrupted task. `/rate-limit-options` starts or cancels the wait, and the setting `autoContinueAtUsageLimit` controls whether it starts by itself. |
| Claude Code Desktop | The usage ring. | The session-limit card has the checkbox "Auto-continue when limits reset". |
| Claude projects | Not passed to the agent, as far as we have seen. | A thread waits and continues by itself. "Continue threads automatically when usage limits reset" in the project settings turns that off. |
| Codex | `/status` and the usage dashboard. | No automatic continuation that we know of, so send "continue". If the account holds credits, Codex can use them once the included limit is reached. |

On Claude plans the window and the week are shared by all models, and the work Claude Code does to wrap up after a window's limit counts toward the week. Resuming a long conversation after a long break reads all of it again, which can take a large share of a window. That is why `autodev` keeps the main chat small and continues from a summary when the tool offers one.

Sources: the Claude Code documentation on [usage limits](https://code.claude.com/docs/en/errors#youve-hit-your-session-limit), [waiting for a reset](https://code.claude.com/docs/en/interactive-mode#wait-for-a-usage-limit-to-reset), [the status line](https://code.claude.com/docs/en/statusline#rate-limit-usage) and [projects](https://code.claude.com/docs/en/claude-projects#usage-limit-reached), and the [Codex pricing page](https://learn.chatgpt.com/docs/pricing).
