import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const file = fileURLToPath(new URL("../data/notes.json", import.meta.url));

// Dates in this file are written as DD.MM.YYYY.
export function loadNotes(path = file) {
  return JSON.parse(readFileSync(path, "utf8"));
}
