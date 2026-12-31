#!/usr/bin/env node
// Checks a change for what makes code expensive to work on, without a model reading it:
// large files that keep growing, copied blocks, and tests that read source code as text.
//
//   node health.mjs [base] [--limit 500] [--allow 20]
//
// base is the commit or branch the task started from. Without it the script uses the
// branch point from the main branch, then uncommitted changes, then the last commit.
// Exit code 1 means that a large file grew or that a long block was copied.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";

const argv = process.argv.slice(2);
function numberOption(name, fallback) {
  const at = argv.indexOf(`--${name}`);
  if (at < 0) return fallback;
  const [, value] = argv.splice(at, 2);
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}
const LIMIT = numberOption("limit", 500); // lines after which a file should stop growing
const ALLOW = numberOption("allow", 20); // lines a large file may still gain for wiring
const WINDOW = 5; // significant lines that must repeat to count as a copy
const LONG_COPY = 8; // a copy this long fails the check

const CODE = /\.(c|cc|cpp|cs|go|h|hpp|java|js|jsx|kt|mjs|cjs|php|py|rb|rs|scala|svelte|swift|ts|tsx|vue)$/i;
const GENERATED =
  /(^|\/)(node_modules|dist|build|out|target|vendor|third_party|coverage|__snapshots__|\.next)\/|\.min\.|\.d\.ts$|\.generated\./;
const TEST =
  /(^|\/)(tests?|__tests__|specs?|e2e)\/|\.(test|spec)\.[a-z]+$|(^|\/)test_[^/]*\.py$|_test\.(go|py|rs)$|Tests?\.(java|kt|cs|swift)$/;
const READS_SOURCE =
  /\b(readFileSync|readFile|read_text|open)\s*\([^)\n]*\.(tsx?|jsx?|mjs|cjs|css|scss|py|rs|go|vue|svelte)\b/;

const git = (...args) => {
  const result = spawnSync("git", ["-c", "core.quotepath=false", ...args], { encoding: "utf8", maxBuffer: 1 << 28 });
  return result.status === 0 ? result.stdout : null;
};

const root = git("rev-parse", "--show-toplevel")?.trim();
if (!root) {
  console.log("Change check skipped: not a git repository.");
  process.exit(0);
}
process.chdir(root);

function findBase() {
  if (argv[0]) return [argv[0], "given"];
  const head = git("rev-parse", "HEAD")?.trim();
  for (const main of ["origin/HEAD", "origin/main", "origin/master", "main", "master"]) {
    const base = git("merge-base", "HEAD", main)?.trim();
    if (base && base !== head) return [base, `branch point from ${main}`];
  }
  if (git("status", "--porcelain")?.trim()) return ["HEAD", "uncommitted changes"];
  return [git("rev-parse", "--verify", "-q", "HEAD~1") ? "HEAD~1" : null, "last commit"];
}

const [base, how] = findBase();
const diff = base ? git("diff", "-U0", "-M", "--no-ext-diff", "--src-prefix=a/", "--dst-prefix=b/", base) : null;
if (diff === null) {
  console.log(`Change check skipped: cannot compare with ${base ?? "an earlier commit"}.`);
  process.exit(argv[0] ? 2 : 0);
}

/** file -> { added: Map(line number -> text), deleted: number of lines } against the base. */
function parseDiff(text) {
  const files = new Map();
  let current = null;
  let inHeader = false;
  let line = 0;
  for (const row of text.split("\n")) {
    if (row.startsWith("diff --git ")) {
      inHeader = true;
      current = null;
    } else if (inHeader && row.startsWith("+++ ")) {
      const name = row.slice(4).replace(/\t.*$/, "");
      if (name.startsWith("b/")) {
        current = { added: new Map(), deleted: 0 };
        files.set(name.slice(2), current);
      }
    } else if (row.startsWith("@@")) {
      inHeader = false;
      line = Number(/^@@ -\d+(?:,\d+)? \+(\d+)/.exec(row)?.[1] ?? 0);
    } else if (inHeader || !current) {
      continue;
    } else if (row.startsWith("+")) {
      current.added.set(line, row.slice(1));
      line += 1;
    } else if (row.startsWith("-")) {
      current.deleted += 1;
    }
  }
  return files;
}

const lineCache = new Map();
/** Lines of a text file in the working tree, or null when it is missing, binary-sized or unreadable. */
function linesOf(file) {
  if (lineCache.has(file)) return lineCache.get(file);
  let lines = null;
  try {
    const stat = fs.statSync(file);
    if (stat.isFile() && stat.size <= 1_500_000) {
      lines = fs.readFileSync(file, "utf8").split("\n");
      if (lines[lines.length - 1] === "") lines.pop();
    }
  } catch {
    // Deleted in the change.
  }
  lineCache.set(file, lines);
  return lines;
}

const isCode = (file) => CODE.test(file) && !GENERATED.test(file);
const listed = (...args) => (git("ls-files", "-z", ...args) ?? "").split("\0").filter(Boolean);

const changes = parseDiff(diff);
for (const file of listed("-o", "--exclude-standard")) {
  const lines = isCode(file) ? linesOf(file) : null;
  if (lines) changes.set(file, { added: new Map(lines.map((text, at) => [at + 1, text])), deleted: 0 });
}

const failures = [];
const notes = [];
const totals = {
  code: { files: 0, added: 0, deleted: 0 },
  tests: { files: 0, added: 0, deleted: 0, created: 0 },
};

for (const [file, change] of changes) {
  const lines = isCode(file) ? linesOf(file) : null;
  if (!lines) continue;
  const now = lines.length;
  const before = now - change.added.size + change.deleted;
  const isTest = TEST.test(file);
  const group = isTest ? totals.tests : totals.code;
  group.files += 1;
  group.added += change.added.size;
  group.deleted += change.deleted;
  if (isTest) {
    if (before <= 0) totals.tests.created += 1;
    for (const [number, text] of change.added) {
      if (READS_SOURCE.test(text)) {
        notes.push(`WARN ${file}:${number} reads source code as text. Test what the code does, not how it is written.`);
      }
    }
  } else if (now > LIMIT && before <= 0) {
    notes.push(`WARN new file ${file} has ${now} lines. Check that it has one responsibility.`);
  } else if (now > LIMIT && now - before > ALLOW) {
    failures.push(
      `${file} grew from ${before} to ${now} lines (+${now - before}; files over ${LIMIT} lines may gain ${ALLOW}). Put the new behavior in its own file, or move a coherent part out first.`,
    );
  }
}

/** Lines that carry meaning: no blanks, brackets, comments, imports or bare keywords. */
function significant(lines) {
  const kept = [];
  for (let at = 0; at < lines.length; at++) {
    const text = lines[at].trim().replace(/\s+/g, " ");
    if (text.length < 4) continue;
    if (/^[\])}{(;,<>/ ]+$/.test(text)) continue;
    if (/^(\/\/|\/\*|\*|#|--|"""|''')/.test(text)) continue;
    if (/^(import|from|export \* from|use|using|include|require|package)\b/.test(text)) continue;
    if (/^<\/[\w.:-]+>[;,)]*$/.test(text)) continue;
    if (/^(}? ?else ?{?|try ?{?|}? ?finally ?{?|break;?|continue;?|return;?|default:|pass|end|fi|done|then|do)$/.test(text)) continue;
    kept.push({ number: at + 1, text });
  }
  return kept;
}

const windowHash = (lines, at) =>
  createHash("md5")
    .update(lines.slice(at, at + WINDOW).map((line) => line.text).join("\n"))
    .digest("base64");

const significantLines = new Map();
const index = new Map(); // window hash -> [[file, position], ...]
for (const file of new Set([...listed(), ...changes.keys()])) {
  if (!isCode(file) || TEST.test(file)) continue;
  const lines = linesOf(file);
  if (!lines) continue;
  const kept = significant(lines);
  significantLines.set(file, kept);
  for (let at = 0; at + WINDOW <= kept.length; at++) {
    const hash = windowHash(kept, at);
    const seen = index.get(hash);
    if (seen) seen.push([file, at]);
    else index.set(hash, [[file, at]]);
  }
}

const copies = [];
for (const [file, change] of changes) {
  const kept = significantLines.get(file);
  if (!kept) continue;
  let open = null;
  for (let at = 0; at + WINDOW <= kept.length; at++) {
    let match = null;
    if (kept.slice(at, at + WINDOW).every((line) => change.added.has(line.number))) {
      const others = (index.get(windowHash(kept, at)) ?? []).filter(
        ([otherFile, otherAt]) => otherFile !== file || Math.abs(otherAt - at) >= WINDOW,
      );
      const continues = open && others.find(([otherFile, otherAt]) => otherFile === open.otherFile && otherAt === open.otherAt + (at - open.at));
      match = continues || others[0] || null;
      if (continues) {
        open.windows += 1;
        continue;
      }
    }
    if (open) copies.push(open);
    open = match ? { file, at, otherFile: match[0], otherAt: match[1], windows: 1 } : null;
  }
  if (open) copies.push(open);
}

const reported = new Set();
copies.sort((a, b) => b.windows - a.windows);
for (const copy of copies) {
  const size = copy.windows + WINDOW - 1;
  const own = significantLines.get(copy.file);
  const other = significantLines.get(copy.otherFile);
  const here = `${copy.file}:${own[copy.at].number}-${own[copy.at + size - 1].number}`;
  const there = `${copy.otherFile}:${other[copy.otherAt].number}-${other[copy.otherAt + size - 1].number}`;
  if (reported.has(`${there}|${here}`) || reported.size >= 5) continue;
  reported.add(`${here}|${there}`);
  const text = `${here} repeats ${there} (${size} lines). Keep one shared version.`;
  if (size >= LONG_COPY) failures.push(`copied block: ${text}`);
  else notes.push(`CHECK possible copy: ${text}`);
}

if (totals.code.added > 0 && totals.tests.added > totals.code.added) {
  notes.push("WARN more test lines than code lines were added. Look for cases that repeat each other or that test wiring.");
}

const shortBase = git("rev-parse", "--short", base)?.trim() ?? base;
const { code, tests } = totals;
console.log(
  `Change check against ${shortBase} (${how}): code +${code.added} -${code.deleted} in ${code.files} files, tests +${tests.added} -${tests.deleted} in ${tests.files} files (${tests.created} new).`,
);
for (const line of failures.slice(0, 12)) console.log(`FAIL ${line}`);
if (failures.length > 12) console.log(`... and ${failures.length - 12} more failures`);
for (const line of notes.slice(0, 8)) console.log(line);
if (failures.length === 0 && notes.length === 0) console.log("OK: no large file grew and no copied block was found.");
process.exit(failures.length > 0 ? 1 : 0);
