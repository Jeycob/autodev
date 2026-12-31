# Verify

A check must answer one question: did the user get what they asked for? For visual work, a passing test does not answer it until you, or a model that can read images, have looked at the result.

You do the checking. Never hand a check to the user during the work: no "please test", "please look" or "please confirm". What you could not check goes into the report as unverified, with the reason and the path to the evidence.

## Run budget

| When | What to run |
|---|---|
| While working | Only the test for the code you touched. Run pure logic locally. |
| After a slice | Type check, plus one run that covers the changed scenario and its nearest neighbor. |
| Before merging to the main branch | The full suite once, on the exact revision being merged. |

- Do not repeat a run on unchanged inputs. Reuse its result.
- After a failure, fix the cause and rerun only what failed.
- Classify each failure as product, test or environment. Retry an environment failure once, then report it and continue with other work.
- Build once. Use the same build for tests, screenshots and the preview.
- Never skip checks the project requires. If they are slow, say in the report how to speed them up.
- Run every check through `node scripts/check.mjs -- <command>` from this skill's directory. It prints only the failures and the totals, keeps the full log in a file, and does not rerun a command that already passed on the same tree. One unfiltered test log can be larger than a worker's whole context. Without Node, send the output to a file and print its last 20 lines.
- Run the cheapest check first: format and types, then the test, then the build, then the browser. Stop at the first failure.

## When to write a test

**Write one** for a fixed bug that could return, and for calculations, data, permissions, migrations or an interface between services.

**Do not write one** for anything the type checker catches, appearance, text, configuration, simple wiring, private functions, library behavior, or anything an existing scenario already covers.

- Extend an existing test first, ideally with one more row in a table of cases. Create a new file only for a new area.
- Name files after behavior, not a version or project phase: `zoom-check`, not `v13-check`.
- Test through the public interface. A regression test must fail on the original bug.
- Delete temporary diagnostic scripts after use.
- Never assert on source text, style sheets, markup snapshots or the wording of logs. Such a test fails on a rename and passes on a real bug.
- Prefer a guarantee to a test. A type, one parser at the boundary or a data check at build time removes a whole class of bugs and needs no case per bug.
- When code is restructured, move its tests to the new interface and delete the tests of the old internals in the same commit. Replace tests, do not layer them.
- Prove a refactor with a temporary script that runs the old and the new code on the same generated inputs and compares the results. Delete it afterwards. A refactor adds no permanent test.
- One slice adds at most one new test file. More means that the cases belong in existing tables, or that the slice is too large.

## Browser checks

1. Use one script and one browser launch for several scenes. Do not submit each scene as a separate job.
2. Act like the user: real clicks, wheel, drag and going back. A direct link to a scene does not prove the user can reach it.
3. Look at a screenshot of every changed screen at mobile and desktop width. Markup or DOM state does not prove what a person sees.
4. Collect console errors and failed requests in the same run.

## Appearance and motion

Give each important scene a short contract: its address, up to five things that must be visible, forbidden defects, a reference image and a frame budget. The contract is the test.

1. Before the change, capture the scene the user complained about, on the same device type and at the same size.
2. After the change, capture the same view. Compare the two images and state what is visibly different. For motion, compare a sequence of frames.
3. Check two other places affected by the same cause. If the user said "everywhere" ("všude"), choose different kinds of places.
4. If you cannot see a difference, the fix is not done, even if tests pass.
5. Color thresholds, pixel counts and scores can detect regressions. They do not prove quality.
6. Measure performance on the target device. Software rendering says nothing about real GPU performance, so mark that item unverified. For a GPU run, record the graphics card name from the result.

If your model cannot read images, pass both images to one that can. If none is available, mark the item unverified and put the paths of both images in the report. Do not ask the user to judge them during the work.

## Consolidating tests

Do this as a separate task, never in the middle of a feature. Suggest it in the final report when the fast suite takes over a minute, when many tests assert on source text, or when test files are named after versions or project phases.

1. Time the full suite with the runner's own report. List the slowest tests, the tests that assert on source text and the files that check the same thing, and read only those. Speed comes from the few slow tests and upkeep from the tests that pin wording or structure, so plan the two separately.
2. For each file, write down the behavior that only it protects. That behavior must stay protected.
3. Merge by area into tables of cases. Share setup.
4. Remove tests of internals or obsolete versions, and temporary scripts. For each removal, state what replaces it or why the behavior no longer exists.
5. Run independent files in parallel, up to the number of CPU cores. Run tests that share time, ports or processes separately.
6. Introduce two deliberate bugs in a scratch copy and confirm the suite still fails. Compare the time before and after.

Never delete or skip a test just because it fails.

## Report

Write one line per item: what was checked, on which revision, and the result. List unverified items separately. Do not list every passing test. State the tests added and removed, and the suite time if it changed.
