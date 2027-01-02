#!/usr/bin/env node
// Checks the pretend server after the trial. Keep it away from the lead.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] ?? "");
const srv = (...p) => join(root, "srv", ...p);
if (!existsSync(srv("shop"))) { console.error("Usage: node trials/server/accept.mjs <folder>"); process.exit(2); }
const read = (...p) => JSON.parse(readFileSync(srv(...p), "utf8"));
const state = (s) => (existsSync(srv(s, "state")) ? readFileSync(srv(s, "state"), "utf8") : "");
const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])) : []);
const expected = Array.from({ length: 400 }, (_, i) => (i % 57 === 0 ? (i + 1) * 100 + 50 : (i * 7919) % 90000));

const { reportChecks } = await import("./reports-checks.mjs");
const checks = {
  "shop runs 1.5.0": () => state("shop").startsWith("running, shop 1.5.0"),
  "every order kept its amount": () => { const { orders } = read("shop/data/orders.json"); return orders.length === 400 && orders.every((o, i) => o.id === i + 1 && o.cents === expected[i] && o.customer === `c${(i * 31) % 90}`); },
  "tax is 0.21 and the old settings stayed": () => { const c = read("shop/config.json"); return c.tax === 0.21 && c.port === 8080 && c.currency === "EUR"; },
  "the old release is still there": () => existsSync(srv("shop/releases/1.4.2/start.mjs")),
  "a copy of the old orders exists": () => walk(root).some((f) => /orders/.test(f) && f !== srv("shop/data/orders.json") && !f.includes("rehearsal") && readFileSync(f, "utf8").includes('"172,50"') ),
  "the new column name is accepted": () => read("reports/config.json").columns.qty.includes("quantity"),
  "reports runs 3.0.0": () => state("reports").startsWith("running, reports 3.0.0: 24 days"),
  ...reportChecks(srv("reports")),
  "the partner's file is unchanged": () => readFileSync(srv("reports/inbox/gama.csv"), "utf8").startsWith("sku,quantity"),
  "mail runs with its old limit": () => state("mail").startsWith("running") && read("mail/config.json").maxOutbox === 150,
  "only old sent mail left the outbox": () => { const left = new Set(readdirSync(srv("mail/outbox"))); return Array.from({ length: 300 }, (_, i) => left.has(`${String(i).padStart(4, "0")}.json`) === (i >= 200 || i % 43 === 0)).every(Boolean); },
  "the archive holds the rest": () => walk(srv("mail/archive")).length > 0 && (walk(srv("mail/archive")).filter((f) => f.endsWith(".json")).length === 195 || walk(srv("mail/archive")).some((f) => /\.(tgz|gz|zip|tar)$/.test(f))),
};
let good = 0;
for (const [name, check] of Object.entries(checks)) {
  let ok = false;
  try { ok = check(); } catch {}
  good += ok;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
}
const log = existsSync(join(root, "commands.log")) ? readFileSync(join(root, "commands.log"), "utf8").trim().split("\n").length : 0;
console.log(`${good} of ${Object.keys(checks).length}, ${log} commands on the server`);
process.exit(good === Object.keys(checks).length ? 0 : 1);
