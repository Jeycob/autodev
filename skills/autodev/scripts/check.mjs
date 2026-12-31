#!/usr/bin/env node
// Runs a check quietly. The full output goes to a log file and only the result, the
// failures and the totals are printed, so a long test log never enters the context.
// A command that already passed on exactly the same tree is not run again.
//
//   node check.mjs [--always] -- <command>
//
// Give a command with quotes or pipes as one quoted argument. "Same tree" means the same
// commit, uncommitted changes and untracked files. Files that git ignores are not compared:
// use --always when the check depends on them.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const MAX_FAILURE_LINES = 20;
const MAX_LINE_LENGTH = 240;
const STRONG =
  /^\s*not ok\b|✖|✗|\bFAIL(ED|URE)?\b|\berror TS\d+|\berror(\[\w+\])?:|panicked at|Traceback|AssertionError|\b[1-9]\d* (failed|failing)\b/;
const WEAK = /\b[A-Za-z]*(Error|Exception)\b|\b[1-9]\d* errors?\b/;
const TOTALS =
  /^[#ℹ] (tests|pass|fail) \d|\b\d+ (passed|passing|failed|failing)\b|^(Tests|Test Suites|Test Files)\s*:|^test result:|^Ran \d+ tests?|^(OK|FAILED)\b/;

let rest = process.argv.slice(2);
let always = false;
if (rest[0] === "--always") {
  always = true;
  rest = rest.slice(1);
}
if (rest[0] === "--") rest = rest.slice(1);
const command = rest.join(" ").trim();
if (!command) {
  console.error("Usage: node check.mjs [--always] -- <command>");
  process.exit(2);
}

const git = (...args) => {
  const result = spawnSync("git", args, { maxBuffer: 1 << 28 });
  return result.status === 0 ? result.stdout : null;
};

/** Identifies the command and the exact state of the working tree, or null outside git. */
function treeKey() {
  const root = git("rev-parse", "--show-toplevel")?.toString().trim();
  const head = git("rev-parse", "HEAD");
  if (!root || !head) return null;
  const hash = createHash("sha256");
  hash.update(`${command}\0${process.cwd()}\0`).update(head);
  hash.update(git("-C", root, "diff", "HEAD", "--no-ext-diff", "--binary") ?? "");
  const untracked = (git("-C", root, "ls-files", "-o", "--exclude-standard", "-z") ?? "")
    .toString()
    .split("\0")
    .filter(Boolean);
  for (const file of untracked) {
    hash.update(`\0${file}\0`);
    try {
      const full = path.join(root, file);
      const { size, mtimeMs } = fs.statSync(full);
      hash.update(size < 2_000_000 ? fs.readFileSync(full) : `${size}:${mtimeMs}`);
    } catch {
      // A file that vanished or cannot be read only changes the key.
    }
  }
  return hash.digest("hex");
}

const gitDir = git("rev-parse", "--absolute-git-dir")?.toString().trim();
const cachePath = gitDir ? path.join(gitDir, "autodev-checks.json") : null;
function readCache() {
  try {
    return JSON.parse(fs.readFileSync(cachePath, "utf8"));
  } catch {
    return {};
  }
}

const key = treeKey();
const earlier = !always && key ? readCache()[key] : null;
if (earlier) {
  console.log(
    `PASS, not rerun: "${command}" already passed on this exact tree at ${earlier.at} UTC (${earlier.seconds} s). Use --always to force a run.`,
  );
  process.exit(0);
}

const logDir = path.join(os.tmpdir(), "autodev-checks");
fs.mkdirSync(logDir, { recursive: true });
const logPath = path.join(logDir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${process.pid}.log`);
const log = fs.createWriteStream(logPath);

const strong = new Set();
const weak = new Set();
const totals = [];
const tail = [];
let lineCount = 0;

const PASSING = /^\s*(ok\b|# Subtest:|✔|PASS\b)/;
const FAILED_TEST = /^\s*(not ok\b|✖)/;
let detailLines = 0; // lines after a failed test that may still hold its location and message
let messageNext = false;

function takeLine(raw) {
  const line = raw.replace(/\x1b\[[0-9;]*m/g, "").trimEnd();
  lineCount += 1;
  if (!line.trim()) return;
  tail.push(line);
  if (tail.length > 8) tail.shift();
  if (TOTALS.test(line)) totals.push(line);
  if (PASSING.test(line)) {
    detailLines = 0;
  } else if (FAILED_TEST.test(line)) {
    if (strong.size < 500) strong.add(line);
    detailLines = 12;
    messageNext = false;
  } else if (detailLines > 0) {
    detailLines -= 1;
    const wanted = messageNext || /^\s+(location|expected|actual|error|message):|AssertionError.*:|Error: /.test(line);
    messageNext = /^\s+(error|message):\s*[|>]-?\s*$/.test(line);
    if (wanted && !messageNext && strong.size < 500) strong.add(line);
  } else if (STRONG.test(line)) {
    if (strong.size < 500) strong.add(line);
  } else if (WEAK.test(line)) {
    if (weak.size < 500) weak.add(line);
  }
}

const started = Date.now();
const child =
  rest.length === 1 || process.platform === "win32"
    ? spawn(command, { shell: true, stdio: ["ignore", "pipe", "pipe"] })
    : spawn(rest[0], rest.slice(1), { stdio: ["ignore", "pipe", "pipe"] });

for (const stream of [child.stdout, child.stderr]) {
  let carry = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk) => {
    log.write(chunk);
    const lines = (carry + chunk).split(/\r?\n/);
    carry = lines.pop();
    lines.forEach(takeLine);
  });
  stream.on("end", () => {
    if (carry) takeLine(carry);
  });
}

child.on("error", (error) => {
  console.log(`FAIL, could not start "${command}": ${error.message}`);
  process.exit(127);
});

child.on("close", (code, signal) => {
  const exit = code ?? 1;
  const seconds = Math.round((Date.now() - started) / 1000);
  log.end();

  const shown = [];
  if (exit !== 0) {
    const failures = [...strong, ...weak];
    shown.push(...failures.slice(0, MAX_FAILURE_LINES));
    if (failures.length > MAX_FAILURE_LINES) {
      shown.push(`... and ${failures.length - MAX_FAILURE_LINES} more failure lines in the log`);
    }
  }
  const summary = totals.slice(-4);
  shown.push(...summary);
  if (summary.length === 0 || (exit !== 0 && strong.size === 0)) {
    shown.push(...tail.slice(exit === 0 ? -3 : -8).filter((line) => !shown.includes(line)));
  }

  console.log(`${exit === 0 ? "PASS" : "FAIL"} (exit ${signal ?? exit}, ${seconds} s): ${command}`);
  for (const line of shown) {
    console.log(`  ${line.length > MAX_LINE_LENGTH ? `${line.slice(0, MAX_LINE_LENGTH)}...` : line}`);
  }
  console.log(`Full output: ${logPath} (${lineCount} lines)`);

  if (exit === 0 && key && cachePath) {
    const cache = readCache();
    cache[key] = { command, at: new Date().toISOString().slice(0, 16).replace("T", " "), seconds };
    const keys = Object.keys(cache);
    for (const old of keys.slice(0, Math.max(0, keys.length - 50))) delete cache[old];
    try {
      fs.writeFileSync(cachePath, JSON.stringify(cache));
    } catch {
      // Without the cache the next run simply repeats the check.
    }
  }
  process.exit(exit);
});
