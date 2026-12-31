#!/usr/bin/env node
import { loadNotes } from "./store.js";
import { listNotes } from "./list.js";

const [command] = process.argv.slice(2);
if (command === "list") {
  for (const line of listNotes(loadNotes())) console.log(line);
} else {
  console.error("Usage: node src/cli.js list");
  process.exit(1);
}
