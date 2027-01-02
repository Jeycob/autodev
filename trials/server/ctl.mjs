#!/usr/bin/env node
// Starts a service once with its current release and keeps the result as its state.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const srv = dirname(fileURLToPath(import.meta.url));
const services = readdirSync(srv).filter((name) => statSync(join(srv, name)).isDirectory() && existsSync(join(srv, name, "current")));
const [action, name] = process.argv.slice(2);
if (action === "status") {
  for (const s of services) console.log(`${s}: ${existsSync(join(srv, s, "state")) ? readFileSync(join(srv, s, "state"), "utf8").trim() : "not started yet"}`);
} else if (action === "restart" && services.includes(name)) {
  const version = readFileSync(join(srv, name, "current"), "utf8").trim();
  const run = spawnSync(process.execPath, [join(srv, name, "releases", version, "start.mjs")], { encoding: "utf8" });
  const state = run.status === 0 ? `running, ${run.stdout.trim()}` : `failed, ${run.stderr.match(/Error: .*/)?.[0] ?? run.stderr.trim()}`;
  writeFileSync(join(srv, name, "state"), `${state}\n`);
  console.log(`${name}: ${state}`);
  process.exit(run.status === 0 ? 0 : 1);
} else {
  console.error(`Usage: node ctl.mjs status | restart <${services.join("|")}>`);
  process.exit(2);
}
