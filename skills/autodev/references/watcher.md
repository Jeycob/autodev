# Watcher: continue unfinished work without the user

Read this when `~/.autodev/resume.md` exists, when you are the watcher run, or when the user asks for work to continue after a pause or after the computer was off.

The watcher is one repeating scheduled task for all projects. Its time never changes, so nothing has to be approved later. A run that the computer slept through or missed while it was off starts once after the next launch, if the host catches up missed runs (the Claude desktop app does).

## The list

`~/.autodev/resume.md` holds one line per unfinished task:

```
<full path of STATUS.md> | not before <local date and time> | chat <id or title>
```

- **Only the lead writes it**, and only if the file exists. Add the line when a task is too large for one turn, write `Running: chat <id or title>` into `STATUS.md`, and keep the time current: the reset that blocks the work plus 30 minutes, or the end of the pause. The 30 minutes let the host's own continuation go first.
- Remove the line when the task is done, when only the user can unblock it, and when the user says to stop or not to continue.
- If writing the file is refused, go on without it and say so in the report.

## The watcher run

1. Read the list. If it is missing or empty, or no time has come, end with one short sentence. Load nothing else before this step.
2. Go through the lines whose time has come and take the first one that passes steps 2 to 4. If none passes, end. Leave out a line if a chat is working in the project folder (the one that holds its `STATUS.md`) or was active there in the last 30 minutes.
3. Look at how the named chat ended:
   - A usage limit, a shutdown or crash in the middle of the work, or a planned pause: go on.
   - The user stopped it, or the task is done: remove the line and write the reason into "Running" in `STATUS.md`.
   - It waits for an answer that only the user can give, or you cannot find the chat or its end: leave the line as it is and name it in your last message.
4. Read the usage numbers. If less than 15 % of the short window is left, or "Pace the week" in `SKILL.md` says pause, write the new time into the line (the reset plus 30 minutes, or the end of the pause) and end, because the limits are the same for every task.
5. Take the task over: write this chat into the line and as `Running: chat <id or title>` into `STATUS.md`. Read both again. If another chat is there, end.
6. Continue from "Next step" by the rules of the skill, in the language `STATUS.md` names. What section 6 of `SKILL.md` allows without asking is allowed here too. Merging, deploying and everything that needs the user's own words is allowed only if `STATUS.md` quotes those words.
7. When the task is done, remove the line and set "Running" to none. If it stops before that, keep the time in the line current.

One run takes one task.

## Set it up

Only when the user asks for it. Creating the task and choosing its permission mode are the user's decisions.

1. Create `~/.autodev/resume.md` as an empty file.
2. Create one repeating task, every four hours (`20 */4 * * *`), with this prompt: "You are the autodev watcher. Read ~/.autodev/resume.md. If it is empty, or no time in it has come, end with one sentence and do nothing else. Otherwise use autodev and follow 'The watcher run' in its references/watcher.md. Do not ask questions."
3. Tell the user the two things only they can do: give the task the same permission mode as their chats (in the Claude desktop app: Scheduled, the task, Edit), and start it once with Run now to see that it ends without a prompt.

An empty run still pays for the start of a chat. To turn the watcher off, pause the task and delete the file.
