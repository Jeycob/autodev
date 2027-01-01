# Expert guides

A guide is a skill by another author about one specialty, such as debugging or interface design. When the work needs one, `autodev` picks it, gives it to the worker and carries out its advice. You never have to name one. Small, obvious changes use none.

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

[When each guide is used](../skills/autodev/references/guides.md#choose).

## Where they come from

The guides are not part of this repository. A script downloads them from GitHub to `~/.cache/autodev-guides` and looks for new versions at most once a week. It needs Node 18 or newer and git. Without them, `autodev` works without guides.

## Safety

Your agent reads text that other people wrote. These rules lower the risk but do not remove it:

- Only Markdown files are kept, no scripts or programs.
- A new version is used only when it is at least three days old.
- Files with certain hidden control characters are rejected.
- A guide cannot grant permissions or change the task.

To hold a source at one version, add `"pin": "<full commit sha>"` to it in [`guides.json`](../skills/autodev/scripts/guides.json). To drop a source, delete its entry there and its folders in `~/.cache/autodev-guides`.
