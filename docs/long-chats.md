# Long chats

With every step, an agent sends the whole chat to the model again. A chat of 250,000 tokens pays for all of them at every command, even if cached text is cheaper. On one computer, two such chats caused about 80 % of the usage of two days.

So `autodev` keeps the main chat small, and replaces it when it has grown too large.

## How it stays small

- Workers read the code, logs and screenshots, and return at most 20 lines.
- Decisions, permissions and the next step are in `STATUS.md`, so the chat does not have to remember them.
- An unrelated topic belongs in a new chat, and `autodev` says so.

**The limit** is half of the context window or about 150,000 tokens, whichever comes first. If the tool itself fills more than 50,000 tokens at the start, the limit is that starting size plus 120,000.

## How a chat is replaced

When an item is finished, the chat is past the limit and work remains:

1. The chat commits its work and writes the state to `STATUS.md`.
2. It starts a new chat in the same folder, with the same title. The new one is told to continue from `STATUS.md`.
3. It shows you the new chat and archives itself. In the Claude desktop app the new chat opens beside the old one, because the app does not switch the window while your cursor is in a text field. If you are looking at another chat at that moment, you find the new one in the sidebar.

Nothing is deleted, and you can open the old chat from the archive. In Claude Code the new chat also gets the line `Previous chat: <id>`. The id is the file name of the old transcript in `~/.claude/projects/`. The new chat does not read it. The line is there for you and for tools that can show the old conversation.

Why not just compact? A compacted chat starts larger than a new one: about 140,000 tokens against 80,000 in the case above.

## Where it works

| Where | What happens |
|---|---|
| Claude desktop app, with the [setup](install.md#the-setup) | The chat replaces itself. |
| A terminal, or a tool whose agent cannot start chats | It compacts and goes on. The report holds a line you can paste into a new chat. |
| A chat that gets its tasks from another agent | It finishes the item and hands the rest back. The sender starts the new chat. |

It also compacts when the setup is missing, when the app refuses a new chat, and when the chat has not finished any item yet.

The Claude desktop app allows a new chat only in a turn that you started with your own message. A chat that `autodev` opened can therefore replace itself only after you have written in it.

**Tested** in January 2027 in the Claude desktop app on Windows: a chat replaced itself, and the new one finished the task. The limit was set low by hand for that trial.

## If one chat coordinates others

All chats use the same allowance. A coordinator that uses `autodev` starts a new chat for each separate task and lets at most two work at a time. In a Claude project, these lines in the project instructions do the same:

```text
- A thread reports only the end of its work, an obstacle or a decision it needs, in at most 10 lines. Details go into a file.
- Every separate task gets a new thread. Resolve a thread when its task is done.
- Write the user's decisions and permissions into the project memory.
- Keep at most two threads working at a time and queue the rest.
```
