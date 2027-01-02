# Full chats and several chats

For a main chat past its limit (section 5 of `SKILL.md`), a chat that gets tasks from another agent, and a lead that coordinates other chats.

## Replace a full chat

This takes the place of compacting when all of these hold: the main chat is past its limit after a finished item, work on the same task remains, the user's instruction files contain the standing instruction "Full chats (autodev)", and the host gives you a tool that starts chats. Then:

1. Commit, and bring `STATUS.md` up to date so that a reader without this chat can go on: the request in the user's words, the language you reply in, decisions, permissions in their own words, branch, next step. Wait for running workers and jobs, or stop the ones you started.
2. Start a new chat in the same folder, with the same title and model, permissions no higher than yours, and a fresh context. Its whole request is this line, written in the user's language: "Use autodev. Continue from <full path of STATUS.md>. Reply in <the user's language>." If the host gives this chat an id (Claude Code: the environment variable `CLAUDE_CODE_SESSION_ID`), end the request with a second line, always in English and with the full id: `Previous chat: <id>`. It is for the user and for tools that show the old chat. The new chat does not read the old one because of it.
3. When the host confirms the start, do no more work on the task here: two chats must not edit the same files. Show the new chat right after the start, and try only once. In the Claude desktop app, open it in split view beside this one: the app refuses to switch the window to it while the user's cursor is in a text field. Then tell the user in one line, and archive this chat as your last step. If only the archiving is refused, say so and stop.

If the start fails or is refused, do not try another way around it and do not ask for it again in this chat. Compact and continue here.

If one of the conditions is missing, compact and continue here as well, and put the one line from step 2 into the final report, so that the user can move to a new chat. Also compact instead while this chat has not finished an item itself, so that chats do not replace each other in a loop. While you pause for a usage limit, do neither. When a message from another agent or a coordinator started the turn, do not start a chat: finish the item, reply with the handoff described above and let the sender start the new one. A subagent never replaces a chat. Never delete one.

## Tasks from another agent, and several chats

- **A chat that keeps receiving tasks** from a coordinator, a project or another agent never ends by itself, so end it on purpose. Once it is past the limit above, do not start another unrelated task of more than about five steps. Answer with a handoff of at most 15 lines and say that the task needs a new chat: goal, state, paths, branch or commit, permissions in the user's own words, next step.
- **If you coordinate other chats:** start a new chat for each separate task and do not send unrelated work to one that has been running for long. Keep at most two working at a time and queue the rest, because they all use the same allowance. Send each only what its task needs, and join small messages into one. After a reset, continue only what the user asked for.
