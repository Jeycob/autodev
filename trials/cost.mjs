#!/usr/bin/env node
// Cost of an agent and of every agent it launched, at list price, from Claude Code's own records.
// Usage: node trials/cost.mjs <folder with agent-*.jsonl> <agent id> [<agent id> ...]
// The records of a chat's agents are in ~/.claude/projects/<project>/<chat id>/subagents.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// USD per million tokens, January 2027: input, cache write for 5 minutes and for 1 hour, cache read, output.
const PRICES = {
  opus: () => [4, 5, 8, 0.2, 20],
  sonnet: () => [2, 2.5, 4, 0.1, 10],
  haiku: (prompt) => (prompt > 100_000 ? [0.5, 0.625, 1, 0.05, 2.5] : [0.1, 0.125, 0.2, 0.01, 0.5]),
};

const [folder, ...ids] = process.argv.slice(2);
if (!ids.length) { console.error("Usage: node trials/cost.mjs <folder with agent-*.jsonl> <agent id> [...]"); process.exit(2); }

const parents = new Map();
for (const name of readdirSync(folder)) {
  const id = name.match(/^agent-(.+)\.meta\.json$/)?.[1];
  if (id) parents.set(id, JSON.parse(readFileSync(join(folder, name), "utf8")).parentAgentId);
}

function measure(id) {
  const file = join(folder, `agent-${id}.jsonl`);
  if (!existsSync(file)) throw new Error(`${file} is missing`);
  const requests = new Map();
  const times = [];
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line) continue;
    const entry = JSON.parse(line);
    if (entry.timestamp) times.push(Date.parse(entry.timestamp));
    // One request is written as several lines. The last one has the final numbers.
    if (entry.type === "assistant" && entry.message?.usage) requests.set(entry.requestId ?? entry.uuid, entry.message);
  }
  let usd = 0;
  let largest = 0;
  let model = "";
  for (const { usage, model: name } of requests.values()) {
    const kind = Object.keys(PRICES).find((key) => name.includes(key));
    if (!kind) continue;
    model = kind;
    const hour = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
    const counts = [usage.input_tokens, (usage.cache_creation_input_tokens ?? 0) - hour, hour, usage.cache_read_input_tokens ?? 0, usage.output_tokens];
    const prompt = counts[0] + counts[1] + counts[2] + counts[3];
    largest = Math.max(largest, prompt);
    usd += PRICES[kind](prompt).reduce((sum, price, i) => sum + price * counts[i], 0) / 1e6;
  }
  const minutes = times.length ? (Math.max(...times) - Math.min(...times)) / 60000 : 0;
  return { model, usd, steps: requests.size, largest, minutes };
}

const children = (id) => [...parents].filter(([, parent]) => parent === id).flatMap(([child]) => [child, ...children(child)]);
const line = (name, m) => console.log(`${name.padEnd(28)} ${m.model.padEnd(7)} ${m.usd.toFixed(2).padStart(6)} USD  ${String(m.steps).padStart(4)} requests  largest context ${Math.round(m.largest / 1000)}k  ${m.minutes.toFixed(1)} min`);
for (const id of ids) {
  const own = measure(id);
  const workers = children(id).map((child) => [child, measure(child)]);
  const total = own.usd + workers.reduce((sum, [, m]) => sum + m.usd, 0);
  console.log(`\n${id}: ${total.toFixed(2)} USD, the agent itself ${own.usd.toFixed(2)}`);
  line("agent", own);
  for (const [child, m] of workers) line(`  ${child}`, m);
}
