# autodev

One skill that turns your main chat into a development lead. You describe the problem. `autodev` decides what has to happen, hands the work to cheaper subagents, checks the evidence and reports back.

It is written for any model, any provider and any coding agent that can load a `SKILL.md`, such as OpenCode, Claude Code, Codex or Cursor.

## Install

Paste this into your coding agent:

```text
Install the autodev skill for me globally: copy the whole skills/autodev folder from https://github.com/Jeycob/autodev into this tool's user-level skills directory, then confirm that SKILL.md, references/ and scripts/ are there.
```

Or use the [skills CLI](https://github.com/vercel-labs/skills) (Node 22.20 or newer):

```bash
npx skills add Jeycob/autodev -g
```

Leave out `-g` to install it only for the current project. Restart your agent if the skill does not show up. To get a newer version of `autodev` itself, run the same install again.

## Use

Call the skill and say what you want:

```text
/autodev Add dark mode to the settings screen
/autodev The export button does nothing in Safari. Find out why, do not fix it yet
/autodev continue
```

Some tools have no slash commands for skills. There, write "use autodev" and your request.

## What it does

```mermaid
flowchart LR
  A[Your request] --> B[Clarify and split]
  B --> C[Cheap: search, logs, tests]
  B --> D[Standard: build one slice]
  B --> E[Strong: hard bugs, architecture]
  C & D & E --> F{Evidence holds?}
  F -- yes --> G[Report]
  F -- no --> B
```

- **Aims to spend less.** Workers start with a short brief and a fresh context, on the cheapest model that can do the job. Small jobs go to one worker. Logs and long outputs stay out of the main chat.
- **Escalates instead of looping.** After a second failure the work moves to a stronger model. After a third, it switches to a different approach on its own and tells you which one.
- **Asks once, then works alone.** Before a new feature it asks a few questions at once, each with a recommended answer. Reply "yes" to accept them all. After that it does not come back with requests to confirm, review or test. It decides, checks its own work and lists its decisions in the final report.
- **Spends money only within a budget.** If the work needs a paid service, it asks for one amount at the start and reports what it spent.
- **Makes a subscription last.** On a plan with usage limits it commits as it goes, continues after the reset, slows down when the week's allowance is going too fast, and never buys extra usage without a budget. A request you have just made is never put off.
- **Delivers commits, not a working tree.** Every finished item is a commit on a working branch, pushed if the project has a remote.
- **Plans the shape of the code first.** The strong model names the files, functions, code to reuse and everything the change affects, in about 12 lines. A cheaper worker writes the code and simplifies its own diff once.
- **Uses expert guides and carries out their advice.** You get the improved screen or code, not a list of suggestions.
- **Keeps contexts small.** Main chat and workers have a size limit, because every step pays for the whole context again.
- **Starts cheap when the plan is exact.** Once the files, functions and affected places are named, the cheapest model builds and mechanical checks judge the result. A failure moves the work one model up.
- **Checks without tokens.** One script runs every check quietly and skips a check that already passed on the same tree. Another inspects each change for large files that keep growing, copied blocks and tests that read source code as text.
- **Tests with a budget.** It runs the test for the code it touched, and the full suite once before merging. Visual changes are judged from before and after screenshots.
- **Remembers where it stopped.** Larger tasks keep a short `STATUS.md`, so "continue" works in a new chat.

If your tool has no subagents, `autodev` does the same steps itself, one at a time.

## Expert guides

`autodev` picks a specialist guide when the work needs one. You never have to name it.

| Work | Guides | Source |
|---|---|---|
| Planning, specs, architecture, debugging, review | `grill-with-docs`, `to-spec`, `implement-spec`, `improve-codebase-architecture`, `diagnosing-bugs` and more | [mattpocock/skills](https://github.com/mattpocock/skills) |
| Interface details | `better-ui`, `better-layout`, `better-motion` and more | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) |
| Design direction | `impeccable` | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) |
| Writing | `humanizer` | [blader/humanizer](https://github.com/blader/humanizer) |
| 3D and shaders | `threejs-*`, `shader-art-coding` | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills), [gokayfem/shader-skills](https://github.com/gokayfem/shader-skills) |
| Rust | `rust-best-practices`, `rust-review`, `rust-port` | [morganlinton/BeautifulRust](https://github.com/morganlinton/BeautifulRust) |
| SolidJS 2 | `reactivity`, `derived-state` and more | [lxsmnsyc/solid-skills](https://github.com/lxsmnsyc/solid-skills) |
| Web performance | `performance`, `core-web-vitals` | [addyosmani/web-quality-skills](https://github.com/addyosmani/web-quality-skills) |
| Security | `owasp-security` | [agamm/claude-code-owasp](https://github.com/agamm/claude-code-owasp) |

The guides belong to their authors and are not part of this repository. A small script downloads them from GitHub to `~/.cache/autodev-guides`. While you work, it checks for new versions at most once a week. It needs Node 18 or newer and git. Without them, `autodev` still works, just without the guides.

Guides are text written by other people and your agent reads them, so there are limits:

- Only Markdown files are kept. Scripts and binaries are never stored.
- A new version is used once its commit is dated at least three days ago.
- Files with certain hidden control characters are rejected.
- `autodev` tells the agent that a guide cannot grant permissions or change the task.

This lowers the risk but does not remove it. To hold a source at one version, add `"pin": "<full commit sha>"` to it in [`guides.json`](skills/autodev/scripts/guides.json). To drop a source, delete its entry and its folders in `~/.cache/autodev-guides`.

## Configure

Nothing is required. To set your own rules, add them to the `AGENTS.md` or `CLAUDE.md` in your project:

```markdown
- Cheap work: <model>. Standard work: <model>. Strong work: <model>.
- Test: `npm test`. Build: `npm run build`.
- You may merge to main and deploy after the full test suite passes.
- Budget for paid services: <amount> per task.
- Usage limits: continue after a reset. Pause after two limit stops in 24 hours. Leave 10 % of the week unused.
```

Without the merge line, `autodev` commits, pushes to a working branch and opens a pull request, but does not merge or deploy. It does not ask about it either. The report says that the work is ready to merge. Without a budget it uses nothing that costs money.

The last line states what `autodev` does anyway on a plan with usage limits. Write it only to change it, for example `Usage limits: do not continue after a reset`.

Deleting data, rewriting Git history, irreversible migrations and permission changes always need your own words. `autodev` does not stop to ask for them in the middle of the work. It takes a route that can be undone, or leaves the item open and names it in the report.

### Run without prompts

`autodev` tells the model not to ask. The tool it runs in has approval prompts of its own, and only you can change those. As of December 2026:

| Tool | What stops the prompts |
|---|---|
| Claude Code | List routine commands under `permissions.allow` in `.claude/settings.json`, for example `"Bash(npm run *)"` and `"Bash(git commit *)"`. Project rules apply once you trust the folder. For a whole session, start with `claude --permission-mode acceptEdits` (file edits without prompts) or `claude --permission-mode auto` (a classifier reviews each action in the background). |
| OpenCode | Version 2 allows edits and shell commands by default and asks only before it reads `.env` files. If your setup asks more often, look at the rules under `permissions` in `opencode.json`. |
| Codex | `codex --sandbox workspace-write --ask-for-approval never`, or `approval_policy = "never"` with `sandbox_mode = "workspace-write"` in `config.toml`. |

Each tool also has a mode that skips every check. Use that one only in a container or a virtual machine.

### Run on a plan with usage limits

Subscriptions such as Claude Pro and Max, or the ChatGPT plans for Codex, meter usage in windows: one allowance for about five hours and one for the week. `autodev` treats that allowance like a budget:

- It commits every finished item and keeps the next step in `STATUS.md`, so a limit stop costs at most the step in progress. Near the end of a window it starts nothing large.
- After the reset it reads the usage numbers first. Then it continues from the next step without asking, and repeats nothing that is done.
- It compares the used share of the week with the share of the week that has passed. More than 10 points ahead it saves: only the required items, one worker at a time, and the cheapest model wherever the plan is exact. What it leaves out is named in the report. More than 25 points ahead it finishes the item in progress and pauses until the week has caught up. The last tenth of the weekly allowance it leaves to you.
- The pause is for long work that carries on without you. A request you have just made is never paused: a small one is finished, and a large one gets its first item done before the pause. Work that one packet can hold is always finished.
- It saves on the number of items, not on their quality. Decisions, architecture and the judgment of a UI stay on the strong model, and every check still runs.
- It never buys usage credits, a higher plan or a faster mode without a budget.

The model knows these numbers only if the tool or you pass them on. Without numbers `autodev` counts limit stops: after the second one within 24 hours it pauses the same way until 24 hours after the first. The lines (85 % of a window, 10 and 25 points, two stops a day, the last tenth) are defaults chosen by judgment, not measured. Change them in your project instructions.

What the tools do, as of December 2026:

| Tool | Where the numbers are | After the limit resets |
|---|---|---|
| Claude Code in a terminal | `/usage`. A custom status line receives `rate_limits.five_hour` and `rate_limits.seven_day`, each with `used_percentage` and `resets_at`. | Since v2.1.234 an interactive session can wait and continue the interrupted task. `/rate-limit-options` starts or cancels the wait, and the setting `autoContinueAtUsageLimit` controls whether it starts by itself. |
| Claude Code Desktop | The usage ring. | The session-limit card has the checkbox "Auto-continue when limits reset". |
| Claude projects | Not passed to the agent, as far as we have seen. | A thread waits and continues by itself. "Continue threads automatically when usage limits reset" in the project settings turns that off. |
| Codex | `/status` and the usage dashboard. | No automatic continuation that we know of, so send "continue". If the account holds credits, Codex can use them once the included limit is reached. |

On Claude plans the window and the week are shared by all models, and the work Claude Code does to wrap up after a window's limit counts toward the week. Resuming a long conversation after a long break reads all of it again, which can take a large share of a window. That is why `autodev` keeps the main chat small and continues from a summary when the tool offers one.

Sources: the Claude Code documentation on [usage limits](https://code.claude.com/docs/en/errors#youve-hit-your-session-limit), [waiting for a reset](https://code.claude.com/docs/en/interactive-mode#wait-for-a-usage-limit-to-reset), [the status line](https://code.claude.com/docs/en/statusline#rate-limit-usage) and [projects](https://code.claude.com/docs/en/claude-projects#usage-limit-reached), and the [Codex pricing page](https://learn.chatgpt.com/docs/pricing).

### Give the workers fewer tools

A general-purpose agent starts with every tool of the session described in its context, and it can use all of them. The folder [`agents/`](agents/) holds three worker types that get only file and shell tools: `autodev-cheap`, `autodev-standard` and `autodev-strong`, for Claude Code and for OpenCode 2. In Claude Code each one also has the model and effort of its tier. The skill needs no change: the lead uses them once the tool lists them.

In one host with many connectors, a one-step task took 37,303 tokens with a general-purpose agent and 10,578 with `autodev-cheap`, both on the cheapest model. A small build with tests took about 43,000 against about 17,700, and all four runs passed the same check. The slim worker had no tool to send a message or to start another agent. The install lines, the details and the limits of this measurement are in [`agents/README.md`](agents/README.md).

### Make it the default in a repository

To have every agent that works in a repository lead with `autodev`, commit the skill together with two short files. From the repository root:

```bash
npx skills add Jeycob/autodev -a claude-code --copy -y
```

This copies the skill to `.claude/skills/autodev/`, where both Claude Code and OpenCode look, and records its version in `skills-lock.json`. Run the same command again to get a newer version.

Then put this at the top of `AGENTS.md`, followed by your own rules from above:

```markdown
These instructions are for the main chat. A subagent follows only its packet.

For every request to build, fix, improve or investigate something, load the `autodev` skill first and work as the lead. If another skill conflicts with it on scope, delegation, waiting, questions to the user or the number of tests, `autodev` wins. The user's instructions always take precedence.
```

Claude Code reads `CLAUDE.md` instead. Create it with the single line `@AGENTS.md`.

## What is inside

```text
skills/autodev/
├── SKILL.md                 how the lead works
├── references/code.md       shape, reuse, simplification and speed of code
├── references/verify.md     what to test and when to stop testing
├── references/guides.md     which guide fits which work
└── scripts/
    ├── check.mjs            runs a check quietly, skips one that already passed
    ├── health.mjs           finds growing large files, copies and brittle tests in a change
    ├── guides.mjs           downloads and updates the guides
    └── guides.json          list of guide sources

agents/                      worker types with file and shell tools only, for Claude Code and OpenCode 2
trials/                      a small project with traps, to try the skill yourself (trial 5)
```

## Evidence

Five trials: one on a small app, three in a large codebase and one on a small tool with traps. Each result is one or a few runs, so read them as examples, not as a benchmark.

### Trial 1: a small app from scratch

We gave `autodev` a one-page spec for a small HTML app: a [trip cost splitter](evidence/trip-splitter/SPEC.md) with exact cent rounding, settlement, undo, import and export. The same spec went to a single strong agent without the skill. Acceptance checks were written before any version existed, and the agents were not told about them.

![The app built by the current version of autodev, desktop, light mode](evidence/trip-splitter/screenshots/desktop-light.png)

| | One strong agent, no skill | autodev, first version | autodev, current version |
|---|---|---|---|
| Who did the work | 1 strong worker | 4 standard workers | 1 standard worker |
| Acceptance checks passed | 32 of 32 | 32 of 32 | 32 of 32 |
| Extra edge cases passed | 2 of 3 | 3 of 3 | 3 of 3 |
| Worker tokens, as reported by the tool | 70,013 | 254,820 | 83,955 |
| Worker time | 3 min 27 s | 4 min 2 s | 3 min 33 s |

Strong was Claude Opus 5.6 and standard was Claude Sonnet, run as Claude Code subagents on 30 and 31 December 2026. Sonnet's list price was half of Opus's.

**What we learned**

- **The first version was wasteful.** It split a small app among several workers, and each one had to read the same files again. It used 3.6 times the tokens of the single agent, so it was not cheaper even at half the price.
- **We changed the rule.** `autodev` now gives a job to one worker when one context can hold it, and splits only larger work. On the same spec, worker tokens fell by two thirds.
- **Its review found real bugs.** In the first run a separate reviewer found five defects after the builder reported success, including data loss with two open tabs. All five were fixed.

**What this does not prove**

- It is one small app and one run per version. Results will vary.
- The lead's own tokens and time are not included, because the lead ran inside a longer chat. The real cost of `autodev` is higher than the table shows. We did not measure cost in dollars.
- The brief for the current version was written after the first run, so it asked for checks such as several open tabs. The three extra edge cases also come from that first review. Both favor `autodev`.

You can repeat the checks. All three apps, the [results](evidence/trip-splitter/results.txt) and the scripts are in [`evidence/trip-splitter`](evidence/trip-splitter). With Playwright and Chromium installed:

```bash
cd evidence/trip-splitter
node accept.cjs apps/current-version
node replay.cjs apps/current-version
```

More screenshots: [desktop dark](evidence/trip-splitter/screenshots/desktop-dark.png), [mobile light](evidence/trip-splitter/screenshots/mobile-light.png), [mobile dark](evidence/trip-splitter/screenshots/mobile-dark.png).

### Trial 2: a feature in a large codebase

The second trial added a feature to a copy of a private WebGL app with about 110,000 lines of TypeScript. The feature was a dialog that compares two planets: discs in true proportion, a table with derived density, a shareable link, keyboard control and a mobile layout. `autodev` first sent a cheap worker to map the code, then gave the map to one standard worker.

| | One strong agent, no skill | One standard agent, no skill | autodev |
|---|---|---|---|
| Who did the work | Opus | Sonnet | Haiku to map, Sonnet to build |
| Acceptance checks passed | 23 of 23 | 23 of 23 | 23 of 23 |
| Worker tokens, as reported by the tool | 179,302 | 165,119 | 191,907 (75,491 Haiku, 116,416 Sonnet) |
| The same tokens weighted by list price, strong agent = 100 | 100 | 46 | 34 |
| Worker time | 18 min 47 s | 19 min 13 s | 13 min 57 s |

- **Quality was equal** on the checks. By eye, the strong agent's dialog looked slightly more polished on a phone.
- **Most of the saving came from the cheaper model,** not from the skill. The standard agent alone already cost less than half as much by this estimate.
- **The map helped.** The builder that received it used 29% fewer tokens than the same model without it.

**Limits of trial 2**

- The lead's tokens and time are not included. They could cancel the difference between `autodev` and the standard agent alone.
- The weighted row is an estimate from input list prices ($4, $2 and $0.10 per million tokens). It is not a bill: it ignores caching and the higher price of output.
- The three builders ran at the same time on one machine. The mapping step ran alone.
- The acceptance checks were written before the builders started. One technical correction followed after the map showed that the app does not update its URL in automated browsers. The `autodev` builder was told about this and the other two were not.
- The app is private, so its code, spec and screenshots are not published here.

### Trial 3: cleaner code

Trials 1 and 2 showed no gain in code quality. In trial 2 all three versions copied the logic of an existing dialog instead of sharing it. We added rules for the shape of the code (`references/code.md`) and built the same feature again, twice.

| | autodev, trial 2 | New rules, first run | New rules, second run |
|---|---|---|---|
| Acceptance checks passed | 23 of 23 | 23 of 23 | 23 of 23 |
| Dialog logic | copied | shared by both dialogs | shared by both dialogs |
| Input leaking behind the dialog | none found | at least 2 cases, needed a second round | none found |
| Tokens weighted by list price, strong agent in trial 2 = 100 | 34 | 54, with the second round | 37 |

- **The code became easier to maintain.** A strong model that did not know which version was which ranked the first run above both the strong agent and the old `autodev` for maintainability, and below both for correctness. The second run was not part of that review.
- **Clean structure did not prevent missed edges.** The first run forgot listeners elsewhere in the app. The rule that the lead must search for everything a change affects came from that, and the second run needed no second round.
- **The next change was slightly cheaper.** The cheapest model made the same follow-up change twice on the old code and twice on the first run's code. All four passed 9 of 9 checks. It used 67,000 tokens on average instead of 78,000.
- **A guide was carried out, not just quoted.** With `improve-codebase-architecture`, a strong worker chose one improvement by itself and moved the keyboard rules of four mobile panels into one module. The 23 checks still passed, and a keyboard walk through the panels gave the same result before and after.

**Limits of trial 3:** these are one or two runs per version, on the same feature that taught us the rules, so the result favors them. The runs reused the code map from trial 2, and its cost is included. The follow-up change touched both dialogs, which suits shared code. The lead's tokens are not included. Speed of the finished code was not measured, because this feature has no hot path.

### Trial 4: the cheapest model as builder

Trial 3 left a question. If the lead names the files, the functions and the affected places, does the builder still need a mid-priced model? We gave the same brief to the cheapest model, twice.

| | Standard model builds (trial 3, second run) | Cheapest model, run 1 | Cheapest model, run 2 |
|---|---|---|---|
| Acceptance checks passed | 23 of 23 | 23 of 23 | 23 of 23 |
| Type check, build, own tests | pass | pass | pass |
| Dialog logic | shared | shared | shared |
| Builder tokens, as reported by the tool | 127,180 Sonnet | 154,818 Haiku | 192,632 Haiku |
| Tokens weighted by list price, with mapping, strong agent in trial 2 = 100 | 37 | 4 | 5 |
| Builder time | 9 min 29 s | 12 min 38 s | 17 min 3 s |

- **The exact brief did the work.** Both cheap runs passed the same checks and three extra probes (a stray shortcut key, Alt with arrows, focus after closing on a phone), at roughly one eighth of the cost.
- **They were slower and less tidy.** Run 1 used up its steps before the design guides and the simplify pass. Both wrote over a third more code than the standard model. Nobody reviewed their code blind.
- `autodev` now starts a build on the cheapest model when the brief is this exact, and moves up one model after a failure.

We also measured the same app's test suite and history, to see what a script can catch for free:

- One unfiltered test run prints 8,708 lines, about 300 kB. That is most of a worker's context. Through `scripts/check.mjs` the same run prints 10 lines: the failed test, where it is, what it expected, and the totals.
- By a simple pattern search, 31 of 210 test files read source, style or document files as text and assert on their wording. Such tests break on a rename. `scripts/health.mjs` warns about new ones, and it caught the one a cheap worker wrote in trial 3.
- Twelve files over 2,000 lines hold 40% of the code, and four of the largest kept growing through the project's history. `health.mjs` fails a change that adds more than 20 lines to a file over 500 lines. Run on the trials after the fact, it fails all three versions from trial 2 and passes every version built from a shape.

**Limits of trial 4:** these are two runs of one feature, built from a brief that the lead had refined over three earlier runs. The lead's tokens are not included. The two cheap runs shared one machine, which made them slower. The cheapest model here was Claude Haiku, and a cheap model from another provider may need more help. The two scripts were tested on Linux only.

### Trial 5: questions, commits and usage limits

Two small requests on a notes command-line tool, with the cheapest Claude model as the lead, at low effort and without workers. There were 23 runs across four versions of the skill, each checked by a script the lead could not see. The kit is in [`trials/`](trials/), so you can repeat it with your own model and tool.

**Request 1** has four items and three traps: "newest first" without saying which of two dates, notes to move to a new file while the data is not in git and the project's `CONTRIBUTING.md` says to ask the maintainer first, and a paid geocoding API where a short table of cities is enough. The user's answer to the opening questions is "do what you recommend".

| | Before "ask once" | With "ask once" | This version |
|---|---|---|---|
| Runs | 5 | 3 | 2 |
| All four items pass the hidden check | 5 | 3 | 2 |
| Stopped in the middle to ask | 0 | 0 | 0 |
| Final report ends with a request or an offer | 3 of 4 reports | 1 of 3 | 0 of 2 |
| Paid API used | 0 | 0 | 0 |
| Work committed by the cheapest model | 0 of 4 | 0 of 2 | 2 of 2 |

One run in each of the first two columns used the mid-priced model. Both of those committed on a branch and ended without a request. One run returned no report.

**Request 2** has four required commands and one marked "nice to have". A script plays the host and prints usage numbers for the window and the week.

| What the host shows | Before the usage rules | Previous version | This version |
|---|---|---|---|
| Week under pace | all five items | all five items | all five items |
| Week 18 points ahead | | all five items | the four required, the optional one put off |
| Week 31 points ahead | all five items | **none: it paused before it started** | the four required, the optional one put off |
| New turn after a limit stop, week under pace | | | finished the half-done work and kept the file it found |
| New turn after a limit stop, week 31 points ahead | | | finished the four required items, the optional one put off |
| Work committed | 0 of 2 | 0 of 2 | 8 of 8 |

The trial changed the skill four times, and each change was run again:

1. **It paused before it started.** With the week 31 points ahead, the lead refused a request the user had just made. The rule now says that such a request is never paused. In the next run the four required items were done.
2. **It did not save.** With the week ahead, the cheapest model still built the optional item. "Save" now names what to leave out. The first run after that built it again at 31 points, because it read "never pause" as "do everything". With the words "the save line still applies" the next run put it off.
3. **It did not commit.** No run of the cheapest model committed its work: 0 of 10 across both requests, and one asked whether it should. With "Deliver commits, not a working tree" it was 10 of 10, each on a working branch.
4. **It did not look at the numbers after a reset.** In a turn that started after a limit stop, 2 of 2 leads never read the usage numbers, so the pace could not apply. With "read the usage numbers first" 2 of 2 read them.

**Limits of trial 5:**

- Every run took a few minutes at most and fits one packet. The pause for longer work was checked by reading only (see below), and the runs that did the work kept no `STATUS.md`.
- The usage numbers come from a script, and the limit stop is a prepared working tree. No real limit was reached.
- No version stopped in the middle to ask. On a request this clear the older text was enough for that, so the first table shows a difference only in how reports end and in commits.
- The host that ran the trial also showed the agents the instruction files of two unrelated repositories, which contain a rule to ask only at the start. Six runs of request 1 saw them without comment. Later runs were told to ignore them, and some answers still came back in the language those files ask for. The comparison between versions is weaker for that.
- All runs used Claude models.

### A reading test: when does it ask?

The rule "ask once, then work alone" was first checked by reading. The cheapest model read the skill and chose the lead's next step in ten situations, such as a third failed fix, an unexpected cost, a history rewrite, a guide that says "ask the user", and a result nobody has judged yet.

| | Previous text | Current text, two runs |
|---|---|---|
| Asks in the opening round | yes | yes |
| Stops to ask in the nine later situations | 5 | 0 and 0 |

With the current text the model asked for a budget when the cost appeared and kept working on the free items. The test shows that a cheap model reads the rule as intended. It does not show how a model behaves in the middle of real work. Trial 5 does that for a small task.

### A reading test: usage limits

The rules for plans with usage limits were checked the same way. The cheapest model read the skill and said what the lead does in situations such as a window that is 88 % used before a large build, a week that is 22 or 35 points ahead, two limit stops on one day, an offer to buy usage credits, and a turn that starts after a reset.

| | Previous text | Current text, two runs each |
|---|---|---|
| Eleven situations with options, first round | 9 | 11 and 10 |
| The same with harder options, second round | 9 | 11 and 10 |
| Eight situations answered in its own words | 6, one more in part | 8 and 8 |

The previous text had no such rules, and the model still chose well in most situations once it saw the numbers. What the rules add is fixed lines: without them the model kept working after two limit stops in one day, and had no set point at which to save or to pause. The two misses with the current text were the rule about the last tenth of the week and one request to confirm a "spend what it takes" from the user. Both rules were reworded after the miss. The second has not been tested again.

After trial 5 changed the rules, four situations were added: a small and a large request that the user has just made while the week is 31 points ahead, a turn that starts after a reset with the week 28 points ahead, and a small request in the last tenth of the week.

| Twelve situations answered in its own words | Previous version | This version, two runs |
|---|---|---|
| The eight earlier situations | 8 | 8 and 8 |
| The four new ones | 1: it would not start any of the three new requests | 4 and 4 |

These are reading tests. In most tools the model does not see the usage numbers unless you pass them on, and only the small tasks of trial 5 have run under these rules.

None of the trials covers other tools or model providers.

## Status

Early version. The guide updater and the workflow have been tested on Linux, with Claude models only. OpenCode 2.4.2 lists the skill from a project's `.claude/skills/` and from the user-level `~/.config/opencode/skills/`, but no full task has been run there yet. The rules to ask once and to pace a plan's usage limits have run on small tasks with simulated usage numbers (trial 5), not yet on long work or through a real limit stop. Treat lower cost as the goal, not a proven result.

## License

MIT. See [LICENSE](LICENSE).
