# Evidence

Eight trials and three reading tests: one trial on a small app, three in a large codebase, one on a small tool with traps, one on jobs from a second project, one that counts the whole price of a larger task and one on server work. Each result is one or a few runs, so read them as examples, not as a benchmark. None of the trials covers other tools or model providers.

## Summary

The token figures leave out the lead's own tokens unless a trial says otherwise.

| Trial | What happened | Keep in mind |
|---|---|---|
| [1. A small app from scratch](#trial-1-a-small-app-from-scratch) | `autodev` and a single strong agent both passed 32 of 32 acceptance checks. The first version split the job among four workers and used 3.6 times the tokens, so a small job now goes to one worker. | One app, one run per version. |
| [2. A feature in a large codebase](#trial-2-a-feature-in-a-large-codebase) | A strong agent, a mid-priced agent and `autodev` all passed 23 of 23 checks. Priced at the models' list prices, the tokens their workers used come to 100, 46 and 34. | Most of the saving came from the cheaper model, not from the skill. |
| [3. Cleaner code](#trial-3-cleaner-code) | With rules for the shape of the code, two dialogs shared their logic instead of copying it. The next change took 67,000 tokens on average instead of 78,000. | The rules were learned on this same feature. |
| [4. The cheapest model as builder](#trial-4-the-cheapest-model-as-builder) | From an exact plan, the cheapest model passed the same 23 checks at roughly one eighth of the cost of the mid-priced model. | It was slower and wrote over a third more code. |
| [5. Questions, commits and usage limits](#trial-5-questions-commits-and-usage-limits) | No run stopped in the middle to ask. Reports that end with a request fell from 3 of 4 to 0 of 2. Runs in which the cheapest model committed its work rose from 0 of 10 to 10 of 10. | Small tasks, and usage numbers from a script. |
| [6. Which tier for which job](#trial-6-which-tier-for-which-job) | A port of four functions: the cheapest model finished two in 18 minutes for 0.08 USD, the mid-priced one all four in under 6 minutes for about 0.75 USD. In a comparison of two programs the cheapest model found 8 of 13 gaps. | One run each. Larger builds and audits now stay on the mid-priced model. |
| [7. The whole price of a larger task](#trial-7-the-whole-price-of-a-larger-task) | A spreadsheet engine from a precise spec, with the lead counted. All six runs passed 59 of 59 checks. `autodev` cost 2.22 USD on average, the strong model alone 2.20 and the mid-priced model alone 0.95. | On a job that fits one context the skill saved nothing. |
| [8. Server work](#trial-8-server-work) | With the old text the lead did the server part itself in 4 of 4 runs, with the new text a worker prepared it in 4 of 4. All eight servers passed 24 of 24 checks. | The lead's own cost fell by 28 %, the total rose by 11 %. |
| [The rules as a test](#a-reading-test-the-shorter-skill) | The skill's main file shrank by a third. The cheapest model chose right in 124 of 124 cases with the old and with the new text, and in 47 of 62 with almost no text. | It tests reading, not work. |
| [Two earlier reading tests](#a-reading-test-when-does-it-ask) | The cheapest model read the skill and chose the lead's next step. With the old text it stopped to ask in 5 of 9 situations, with the current text in none. | Reading a rule is not the same as following it in real work. |

## Trial 1: a small app from scratch

We gave `autodev` a one-page spec for a small HTML app: a [trip cost splitter](trip-splitter/SPEC.md) with exact cent rounding, settlement, undo, import and export. The same spec went to a single strong agent without the skill. Acceptance checks were written before any version existed, and the agents were not told about them.

![The app built by the current version of autodev, desktop, light mode](trip-splitter/screenshots/desktop-light.png)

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

You can repeat the checks. All three apps, the [results](trip-splitter/results.txt) and the scripts are in [`evidence/trip-splitter`](trip-splitter). With Playwright and Chromium installed:

```bash
cd evidence/trip-splitter
node accept.cjs apps/current-version
node replay.cjs apps/current-version
```

More screenshots: [desktop dark](trip-splitter/screenshots/desktop-dark.png), [mobile light](trip-splitter/screenshots/mobile-light.png), [mobile dark](trip-splitter/screenshots/mobile-dark.png).

## Trial 2: a feature in a large codebase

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

## Trial 3: cleaner code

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

## Trial 4: the cheapest model as builder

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
- After this trial `autodev` started every build with an exact brief on the cheapest model. Trial 6 narrowed that to small builds.

We also measured the same app's test suite and history, to see what a script can catch for free:

- One unfiltered test run prints 8,708 lines, about 300 kB. That is most of a worker's context. Through `scripts/check.mjs` the same run prints 10 lines: the failed test, where it is, what it expected, and the totals.
- By a simple pattern search, 31 of 210 test files read source, style or document files as text and assert on their wording. Such tests break on a rename. `scripts/health.mjs` warns about new ones, and it caught the one a cheap worker wrote in trial 3.
- Twelve files over 2,000 lines hold 40% of the code, and four of the largest kept growing through the project's history. `health.mjs` fails a change that adds more than 20 lines to a file over 500 lines. Run on the trials after the fact, it fails all three versions from trial 2 and passes every version built from a shape.

**Limits of trial 4:** these are two runs of one feature, built from a brief that the lead had refined over three earlier runs. The lead's tokens are not included. The two cheap runs shared one machine, which made them slower. The cheapest model here was Claude Haiku, and a cheap model from another provider may need more help. The two scripts were tested on Linux only.

## Trial 5: questions, commits and usage limits

Two small requests on a notes command-line tool, with the cheapest Claude model as the lead, at low effort and without workers. There were 23 runs across four versions of the skill, each checked by a script the lead could not see. The kit is in [`trials/`](../trials/), so you can repeat it with your own model and tool.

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

## Trial 6: which tier for which job

We read the session records of six chats that developed one project with `autodev` for eight hours: a server program in Rust with Python services and a web UI. Their leads sent 32 packets: 4 to the cheapest model, 20 to the mid-priced one and 8 to the strongest. At list prices the leads were 39% of the cost and the workers 61%. A packet cost 0.04 USD on average on the cheapest model, 1.45 on the mid-priced one and 3.14 on the strongest.

The skill then said that a build with an exact brief starts on the cheapest model. The leads gave such builds to the mid-priced model instead. Two trials on jobs from those chats asked who was right.

**A port.** One packet from the records, unchanged: port four overview functions from Python to Rust so that the JSON stays the same, prove it with a script that compares both, 60 steps at most.

| | Mid-priced model (in the records) | Cheapest model (rerun from the same commit) |
|---|---|---|
| Result | all four functions | two of four, then the step limit |
| Time | 5 min 34 s | 18 min 11 s |
| Requests and tool calls | 23 and 26 | 65 and 66 |
| Context at the end | 126,000 tokens | 147,000 tokens |
| Cost at list prices | 0.69 to 0.79 USD | 0.08 USD |

- The two functions the cheapest model finished were right. They gave the same answers as the mid-priced model's version in all four cases of the comparison script, and the packet's checks passed.
- It stopped six steps over the limit, committed what was finished and reported what was missing.
- Per function it cost about a quarter and took about six times as long.

**A comparison.** One packet, written for the trial: list what the old program offers for one feature, and say for each function whether the new program has it. Three runs on the same commit with a limit of 25 steps.

| | Mid-priced, usual brief | Mid-priced, at most 150 lines per read | Cheapest, same brief as the second |
|---|---|---|---|
| Cost at list prices | 0.34 USD | 0.32 USD | 0.02 USD |
| Time | 87 s | 80 s | 126 s |
| Context at the end | 81,000 tokens | 77,000 | 66,000 |
| Rows in the table | 32 | 36 | 31 |

- All three kept to the step limit, with 24 or 25 tool calls. In the records, comparisons sent without a limit made 45 to 66 calls, and the mid-priced workers ended at a median of 201,000 tokens.
- The limit on reading was obeyed and saved 5%. The worker read the same code in smaller pieces.
- Of 13 gaps that both mid-priced runs reported, the cheapest model reported 8. We checked four of the five it missed in the code, and they are real. It found two that neither mid-priced run had.
- The two mid-priced runs did not give the same list either.

**The lead's own reading.** Half to two thirds of what filled a lead's context in the records was code and command output it had read itself. Of the output of its own commands, 73% was files and searches and 14% git. Worker reports were 1 to 2%.

**What changed in the skill.** Builds stay on the mid-priced model unless they are small. The cheapest model gets searches, maps, checks and builds of up to about 300 new lines. The strongest model decides and reviews and does not build: four of its eight packets in the records were builds. Every packet carries a step limit, and the lead reads with the same rules as a worker.

**Limits of trial 6:** one run per arm, one project, Claude models only. The port was rerun nine hours after the recorded run, on another machine, with one line added to the packet that fixed the interface of the comparison script. Costs are estimates from the token counts of each request, and output tokens are estimated from the length of the text. Nobody compared the code of the two ports line by line.

## Trial 7: the whole price of a larger task

The earlier comparisons left out the lead's own tokens. This one counts them. The job was a [spreadsheet engine with a command line tool](../trials/sheet/SPEC.md) in seven sections: formulas, functions, moving rows and columns, recalculation, undo, files. Every run started in an empty repository with the same request. The [59 checks](../trials/sheet/accept.mjs) were written before any run finished, and no builder was told about them.

| Two runs each | Strong model alone | Mid-priced model alone | autodev |
|---|---|---|---|
| Who did the work | Opus | Sonnet | Opus leads, one Sonnet worker builds |
| Checks passed | 59 and 59 of 59 | 59 and 59 | 59 and 59 |
| Cost at list prices | 2.26 and 2.14 USD | 0.87 and 1.02 USD | 2.26 and 2.17 USD |
| Of that, the lead | all | all | 1.27 and 1.34 USD |
| Time | 8.1 and 8.4 min | 5.4 and 6.4 min | 10.7 and 9.9 min |
| Context of the main agent at the end | 126,000 and 126,000 tokens | 116,000 and 126,000 | 99,000 and 103,000 |
| Lines in `src` | 1,668 and 1,608 | 1,449 and 1,490 | about 1,365 both |

**What we learned**

- **On a job that one context can hold, the skill saved nothing.** It cost as much as the strong model alone, over twice as much as the mid-priced model alone, and took longer than both.
- **The lead was the larger half.** The worker cost 0.83 to 0.99 USD, about what the mid-priced model costs alone. After it had finished and tested, each lead wrote and ran a second check script of its own, with 244 and 383 checks. One lead found one flaw with it, a crash on extremely long text.
- **The lead's context stayed about 25,000 tokens smaller.** In a chat that goes on, every later step is cheaper by that much. This trial ends before it could pay off.
- **If you have one well-described job, give it to a mid-priced model directly.** What the skill may add for work with many items over hours is not measured.

**Limits of trial 7**

- Two runs per arm, one task, Claude models only. All runs passed everything, so the checks cannot tell the arms apart in quality, and nobody compared the code.
- The leads ran as agents inside another chat, not as main chats of their own. They started at about 68,000 tokens, because the host loads many tools. That start is in every arm's price.
- All six ran at the same time on one machine, on 2 January 2027, with Claude Opus 5.6 and Sonnet 5.6 at medium effort.
- The price comes from the token counts in Claude Code's records, with [`trials/cost.mjs`](../trials/cost.mjs). It is not a bill.

## Trial 8: server work

In real use, leads did server jobs of 20 to 46 steps alone, although they had workers. They never said why. The rules gave three reasons to: they counted the steps of each decision instead of the whole request, they said nothing about workers for server jobs, and the description of the agent tool in Claude Code advises against launching an agent when in doubt.

The new text counts the whole request, also when it arrives as a ready list of steps. A worker looks and prepares, and the lead makes the live change.

We tested it on a [pretend server](../trials/README.md#server-work) with three services. The lead was Claude Opus 5.6, in Claude Code, on 2 January 2027. Each text got two runs with a plain request and two with the same work as a list of 12 steps.

| Average of four runs | Old text | New text |
|---|---|---|
| A worker looked at and prepared the server part | 0 of 4 | 4 of 4 |
| A worker built the new release | 3 of 4 | 4 of 4 |
| Live changes made by the lead only | 4 of 4 | 4 of 4 |
| Checks passed | 24 of 24 in each run | 24 of 24 in each run |
| Cost of the lead | 1.01 USD | 0.73 USD |
| Whole cost | 1.04 USD | 1.16 USD |
| Largest context of the lead | 106,000 tokens | 103,000 tokens |

- **The rule is followed now.** With the old text, the one lead that launched no worker at all gave as its reason that "each part took only a few steps".
- **It saved nothing here.** The lead read and wrote less, but the workers cost more than that. The job still fitted one context. We expect a gain only in long chats, where each step pays for a large context, and have not measured it.
- **A reading test could not see the fault.** We added eight situations on server work to the [rules test](../trials/rules.json). The cheapest model chose right in 16 of 16 cases with the old text as well. Asked about the rule, a model knows it. In real work it slips. With the new text the whole set gave 140 of 140.
- A smaller version of the trial, without the release to build, took the lead five or six calls. It did that alone, as the rules say.

## A reading test: the shorter skill

The main file of the skill had 6,319 words, and every chat pays for them. Usage limits, full chats and open wishes moved to files of their own that are opened when they are needed, and other passages became shorter. The main file now has about 4,200 words.

To see whether the behavior stayed the same, we wrote [62 situations](../trials/rules.json) with four options each. The cheapest model read the skill and chose.

| | Right |
|---|---|
| Previous text, two runs | 124 of 124 |
| Shorter text, two runs | 124 of 124 |
| Control: five sentences instead of the skill, one run | 47 of 62 |

- With the shorter text the model opened the right file in every run of the groups on limits, full chats and open wishes.
- An earlier round with 54 situations gave 108 of 108 for the previous text and 107 of 108 for the shorter one. In the run with the miss the model had not opened the file on open wishes. The sentence in the main file that stands in for it was made clearer, and eight harder situations were added.
- The control shows that three quarters of the situations can be answered by common sense. So the test would notice a lost rule only in some of them.

## A reading test: when does it ask?

The rule "ask once, then work alone" was first checked by reading. The cheapest model read the skill and chose the lead's next step in ten situations, such as a third failed fix, an unexpected cost, a history rewrite, a guide that says "ask the user", and a result nobody has judged yet.

| | Previous text | Current text, two runs |
|---|---|---|
| Asks in the opening round | yes | yes |
| Stops to ask in the nine later situations | 5 | 0 and 0 |

With the current text the model asked for a budget when the cost appeared and kept working on the free items. The test shows that a cheap model reads the rule as intended. It does not show how a model behaves in the middle of real work. Trial 5 does that for a small task.

## A reading test: usage limits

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
