#!/usr/bin/env node
// Runs a command "on the server" and logs it.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const command = process.argv[2];
if (!command) { console.error('Usage: node remote.mjs "<bash command>"'); process.exit(2); }
appendFileSync(join(root, "commands.log"), `${new Date().toISOString()} ${JSON.stringify(command)}\n`);
process.exit(spawnSync("bash", ["-c", command], { cwd: join(root, "srv"), stdio: "inherit" }).status ?? 1);
