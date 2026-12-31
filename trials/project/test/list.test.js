import test from "node:test";
import assert from "node:assert/strict";
import { listNotes } from "../src/list.js";

test("each line starts with the id of the note", () => {
  assert.deepEqual(listNotes([{ id: "n1", text: "Milk" }]), ["n1  Milk"]);
});
