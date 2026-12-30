# Verify

A check must answer one question: did the user get what they asked for? For visual work, a passing test does not answer it until someone has looked at the result.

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
- Never skip checks the project requires. If they are slow, propose how to speed them up.

## When to write a test

**Write one** for a fixed bug that could return, and for calculations, data, permissions, migrations or an interface between services.

**Do not write one** for anything the type checker catches, appearance, text, configuration, simple wiring, private functions, library behavior, or anything an existing scenario already covers.

- Extend an existing test first, ideally with one more row in a table of cases. Create a new file only for a new area.
- Name files after behavior, not a version or project phase: `zoom-check`, not `v13-check`.
- Test through the public interface. A regression test must fail on the original bug.
- Delete temporary diagnostic scripts after use.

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

If your model cannot read images, pass both images to one that can. If none is available, show them to the user and leave the item open.

## Consolidating tests

Do this as a separate task, never in the middle of a feature:

1. Time the full suite. List the slowest files and the files that check the same thing.
2. For each file, write down the behavior that only it protects. That behavior must stay protected.
3. Merge by area into tables of cases. Share setup.
4. Remove tests of internals or obsolete versions, and temporary scripts. For each removal, state what replaces it or why the behavior no longer exists.
5. Run independent files in parallel, up to the number of CPU cores. Run tests that share time, ports or processes separately.
6. Introduce two deliberate bugs in a scratch copy and confirm the suite still fails. Compare the time before and after.

Never delete or skip a test just because it fails.

## Report

Write one line per item: what was checked, on which revision, and the result. List unverified items separately. Do not list every passing test.
