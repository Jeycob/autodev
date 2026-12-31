# Expert guides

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

This lowers the risk but does not remove it. To hold a source at one version, add `"pin": "<full commit sha>"` to it in [`guides.json`](../skills/autodev/scripts/guides.json). To drop a source, delete its entry and its folders in `~/.cache/autodev-guides`.
