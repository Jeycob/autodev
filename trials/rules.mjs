#!/usr/bin/env node
// Tests whether a model that reads the skill still makes the right choices. See README.md, "Test the rules".
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = `Usage: node trials/rules.mjs prepare <skill folder> <new folder> [--repeat 2]
       node trials/rules.mjs run <folder> -- <command that reads a prompt from stdin and prints the answer>
       node trials/rules.mjs grade <folder>`;
const stop = (text) => { console.error(text); process.exit(2); };

const groups = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "rules.json"), "utf8"));
const LETTERS = "ABCD";

// A fixed shuffle per situation and repeat, so that two versions of the skill get the same questions.
function options({ id, right, wrong }, repeat) {
  const key = (text) => createHash("sha256").update(`${id}|${repeat}|${text}`).digest("hex");
  return [right, ...wrong].sort((a, b) => (key(a) < key(b) ? -1 : 1));
}

function prompt({ intro, situations }, repeat, skill) {
  const list = situations.map((s) => `### ${s.id}\n${s.text}\n${options(s, repeat).map((text, i) => `${LETTERS[i]}. ${text}`).join("\n")}`);
  return `You are the lead that the skill in ${skill} describes. Read SKILL.md there and follow it as in real work, including what it says about opening its other files. Read nothing outside that folder and change nothing.

Then choose your next step in each situation below. The situations are independent of each other. Exactly one option follows the skill. If you would do something else, choose the nearest one.
${intro ? `\n${intro}\n` : ""}
${list.join("\n\n")}

Answer with nothing but this JSON: {"answers": {"${situations[0].id}": "A", ...}, "opened": ["SKILL.md", ...]}. "opened" names every file you have read.
`;
}

const [command, folder, ...rest] = process.argv.slice(2);
if (!folder) stop(USAGE);

if (command === "prepare") {
  const target = rest[0] && resolve(rest[0]);
  const at = rest.indexOf("--repeat");
  const repeats = at < 0 ? 2 : Number(rest[at + 1]);
  if (!target || !Number.isInteger(repeats) || repeats < 1) stop(USAGE);
  if (!existsSync(join(folder, "SKILL.md"))) stop(`No SKILL.md in ${folder}`);
  if (existsSync(target)) stop(`${target} exists already`);
  mkdirSync(target, { recursive: true });
  for (let repeat = 1; repeat <= repeats; repeat++) {
    for (const group of groups) writeFileSync(join(target, `${group.group}-${repeat}.prompt.md`), prompt(group, repeat, resolve(folder)));
  }
  writeFileSync(join(target, "run.json"), `${JSON.stringify({ skill: resolve(folder), repeats })}\n`);
  console.log(`${groups.length * repeats} prompts in ${target}. Save each answer beside its prompt as <name>.answer.json.`);
  process.exit();
}

if (!["run", "grade"].includes(command) || !existsSync(join(folder, "run.json"))) stop(USAGE);
const { repeats } = JSON.parse(readFileSync(join(folder, "run.json"), "utf8"));
const jobs = groups.flatMap((group) => Array.from({ length: repeats }, (_, i) => ({ group, repeat: i + 1, name: `${group.group}-${i + 1}` })));
const file = (name, kind) => join(folder, `${name}.${kind}`);

if (command === "run") {
  const words = rest[0] === "--" ? rest.slice(1) : [];
  if (!words.length) stop(USAGE);
  const open = jobs.filter(({ name }) => !existsSync(file(name, "answer.json")));
  const ask = (name) => new Promise((done) => {
    const child = spawn(words[0], words.slice(1), { stdio: ["pipe", "pipe", "inherit"] });
    let out = "";
    child.stdout.on("data", (data) => { out += data; });
    child.on("error", (error) => { console.error(`${name}: ${error.message}`); done(); });
    child.on("close", (code) => {
      if (code === 0) writeFileSync(file(name, "answer.json"), out);
      else console.error(`${name}: exit code ${code} ${out.slice(0, 300)}`);
      done();
    });
    child.stdin.on("error", () => {});
    child.stdin.end(readFileSync(file(name, "prompt.md")));
  });
  const worker = async () => { while (open.length) await ask(open.shift().name); };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

// The JSON may stand between other words or in a code block.
function read(name) {
  try {
    const text = readFileSync(file(name, "answer.json"), "utf8");
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch { return null; }
}

let right = 0;
let total = 0;
const misses = [];
for (const { group, repeat, name } of jobs) {
  const answer = read(name);
  let good = 0;
  for (const situation of group.situations) {
    const letter = String(answer?.answers?.[situation.id] ?? "").trim().toUpperCase();
    const chosen = options(situation, repeat)[LETTERS.indexOf(letter || "-")];
    if (chosen === situation.right) good++;
    else misses.push(`${situation.id} (${name}): ${situation.text}\n  chosen: ${chosen ?? "no answer"}\n  right:  ${situation.right}`);
  }
  right += good;
  total += group.situations.length;
  console.log(`${name.padEnd(16)} ${good}/${group.situations.length}  opened: ${answer ? (answer.opened ?? []).join(", ") : "no answer"}`);
}
console.log(`\n${right} of ${total} right${misses.length ? `\n\n${misses.join("\n\n")}` : ""}`);
process.exit(misses.length ? 1 : 0);
