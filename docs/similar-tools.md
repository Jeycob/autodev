# Similar tools

Other projects also let one agent lead and others work. This page says how they solve the same problems and where they do better. It is based on their repositories and documentation, read on 2 January 2027. We ran none of them, and we know of no measurement that compares any of them with `autodev`.

## In short

- **Nobody else we found combines** one round of questions, model tiers, step limits, handing over a full chat and pacing of usage limits in one small text.
- **Several do single things better.** The largest gap in `autodev` is that nothing enforces its rules: it is a text that the lead may fail to follow. Others use hooks, small programs that the coding tool runs by itself.
- **Large projects are much better tested by use.** Superpowers has about 347,000 stars on GitHub.

## Comparison

| Tool | When it delegates | Better than autodev | Worse than autodev |
|---|---|---|---|
| [Superpowers](https://github.com/obra/superpowers) | For a written plan. You choose whether subagents carry it out. | A separate reviewer after each task. A log of decisions with what it costs if they are wrong. | A review per task is expensive for small work. No pacing of usage limits. |
| [oh-my-claudecode](https://github.com/Yeachan-Heo/oh-my-claudecode) | Always for changes in several files, debugging and reviews. | A hook warns the lead, or stops it, when it edits source files itself. | A large plugin with many modes. The hook does not cover shell commands, so not server work either. |
| [oh-my-openagent](https://github.com/code-yeongyu/oh-my-openagent) | By default. The lead works alone only when a task is "super simple". | A reminder follows each edit that the lead makes itself. Work continues by itself while items are open. | Needs its own environment. |
| [GSD Core](https://github.com/open-gsd/gsd-core) | By command: a quick one works alone, a phase always uses agents. | A hook measures the context and warns at 35 % and 25 % left. Before it resumes, it compares its notes with Git. | Many commands, and more steps per phase. |
| [BMAD Method](https://github.com/bmad-code-org/BMAD-METHOD) | By the route chosen for the task. | Several reviewers with different views, and the lead sorts their findings. | Reviewers run on the same model as the lead, not on a cheaper one. |
| [Ralph](https://github.com/snarktank/ralph) | A script starts a fresh agent for each item. | The context cannot fill up. | No model tiers, and nobody judges between the rounds. |
| [Claude Code itself](https://code.claude.com/docs/en/sub-agents) | The model decides. | Hard limits on turns, hooks, scripted workflows. | Parts to build with, not a way of working. |

We found no rule for server work in any of them, but we did not search all of their files.

## Does delegating pay off?

- **For reading, yes.** In a [study from December 2026](https://arxiv.org/abs/2612.02273) a strong model could hand parts to cheaper helpers that only read. The median cost fell by about 13 % when fixing issues and by 45 to 83 % in code reviews, with no significant change in quality. The saving came mainly from a shorter path of the lead.
- **Not in general.** In [another study](https://arxiv.org/abs/2606.05670) five of six setups with several agents did worse than one agent. They all used the same model, so it says nothing about cheaper workers.

We read only the summaries of both studies. Our own trials agree: on a job that fits one agent, `autodev` [saved nothing](../evidence/README.md#trial-7-the-whole-price-of-a-larger-task).

## Worth taking over

None of this is built yet.

1. A hook that counts the lead's own steps and reminds it to delegate. It would work only in tools with hooks.
2. A hard step limit in the [slim workers](../agents/README.md), instead of a number in the brief.
3. A second look by a fresh agent at changes that can lose data or break a live server, even when the tests pass.
4. A comparison of `STATUS.md` with Git before work continues in a new chat.
