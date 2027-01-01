# Long chats

Every step of an agent sends the whole chat to the model again. A chat of 250,000 tokens pays for those tokens at every command it runs, even at the lower price of cached text. That makes one long chat the most expensive habit there is.

On one computer, two chats that ran for most of a day at about 245,000 tokens per step made about 80 % of the usage of two days. Reading their own history again was half of the cost. The rules on this page come from that analysis.

## What keeps a chat small

- **Workers do the reading.** Code search, logs, test runs and series of screenshots happen in a subagent, which returns at most 20 lines.
- **The state lives in a file.** Decisions, permissions and the next step are in `STATUS.md`, 40 lines at most, so the chat does not have to remember them.
- **One task, one chat.** For an unrelated topic `autodev` suggests a new chat.
- **A limit.** The main chat stays below about 150,000 tokens, or half of the context window if that is less. Where the tool itself fills more than 50,000 tokens at the start, the limit is the starting size plus 120,000.

## How a full chat is replaced

Compacting a chat keeps it going, but it starts larger than a new one: about 140,000 tokens against 80,000 in the case above. So with the [setup](install.md#the-setup) in place, `autodev` moves to a new chat instead.

```mermaid
flowchart LR
  A[Item finished] --> B{Past the limit,<br/>work remains?}
  B -- no --> A
  B -- yes --> C[Save the state<br/>to STATUS.md]
  C --> D[Start a new chat:<br/>same folder, same title]
  D --> E[Show it, archive<br/>the old one]
  E --> A
```

The new chat gets one line, in your language: continue from `STATUS.md`. Nothing is deleted, and you can open the old chat from the archive. In Claude Code a second line, `Previous chat: <id>`, names the chat it replaced. The id is the file name of the old transcript in `~/.claude/projects/`, so an extension of your own can show the old conversation above the new one without adding it to the context.

`autodev` compacts and stays in the same chat when the setup is missing, when the tool cannot start chats or refuses to, or when the chat has not finished an item yet. The last rule keeps chats from replacing each other in a loop.

## What each tool allows

| Where | What happens |
|---|---|
| Claude desktop app | The chat replaces itself. See the limits below. |
| A terminal, or a tool whose agent cannot start chats | `autodev` compacts and goes on. The report holds one line to paste into a new chat. |
| A chat that a coordinator or another agent feeds | It finishes its item and hands the rest back. The sender starts the new chat. |

The Claude desktop app starts a new chat only in a turn that began with your own message. It refuses in a turn that a background notification, another chat or a coordinator began, and in a chat that works on a task another chat gave it. A chat that `autodev` started can therefore replace itself only after you have written in it. Until then it compacts.

**Tested** in January 2027 in the Claude desktop app on Windows: a chat replaced itself without help. The new one had the same title, went on from `STATUS.md` in the user's language and finished the task, and the old one was archived. The limit was set by hand for that trial, so a replacement at the real size has not been seen yet.

## If you coordinate several chats

All of them use the same allowance. `autodev` starts a new chat for each separate task, lets at most two work at a time, sends each only what it needs, and after a usage limit continues only what you asked for.

In a Claude project, these lines in the project instructions do the same for its coordinator:

```text
- A thread reports only the end of its work, an obstacle or a decision it needs, in at most 10 lines. Details go into a file.
- Every separate task gets a new thread. Resolve a thread when its task is done.
- Write the user's decisions and permissions into the project memory.
- Keep at most two threads working at a time and queue the rest.
```
