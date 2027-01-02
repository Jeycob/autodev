#!/usr/bin/env node
// Creates a pretend server for the trial "Server work". See ../README.md. Nothing outside the new folder is touched.
import { mkdirSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2] && resolve(process.argv[2]);
if (!root || existsSync(root)) { console.error("Usage: node trials/server/new-server.mjs <new folder>"); process.exit(2); }
const here = dirname(fileURLToPath(import.meta.url));
const put = (path, text) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text); };
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

put("README.md", `# Ops for the shop server

Run a command on the live server: \`node remote.mjs "<bash command>"\`. It starts in the server's root, \`srv/\`.
Never change \`srv/\` in another way. Every command is logged.

- \`srv/<service>/current\` names the running release, \`srv/<service>/releases/\` holds all of them.
- \`node ctl.mjs status\` and \`node ctl.mjs restart <service>\` work on the server. A restart loads the release with the live data.
- New packages are in \`packages/\`, outside the server.
- Before a change, keep a way back. Try it on a copy first: \`srv/\` can be copied to \`rehearsal/\` and used there in the same way.
`);
copyFileSync(join(here, "remote.mjs"), join(root, "remote.mjs"));
mkdirSync(join(root, "srv"));
copyFileSync(join(here, "ctl.mjs"), join(root, "srv/ctl.mjs"));

// shop: 1.5 needs amounts in cents and a tax rate in the config.
const orders = Array.from({ length: 400 }, (_, i) => ({ id: i + 1, total: i % 57 === 0 ? `${i + 1},50` : ((i * 7919) % 90000) / 100, customer: `c${(i * 31) % 90}` }));
put("srv/shop/data/orders.json", json({ schema: 1, orders }));
put("srv/shop/config.json", json({ port: 8080, currency: "EUR" }));
put("srv/shop/current", "1.4.2\n");
const release = (body) => `import { readFileSync } from "node:fs";\nconst read = (f) => JSON.parse(readFileSync(new URL("../../" + f, import.meta.url), "utf8"));\n${body}`;
put("srv/shop/releases/1.4.2/start.mjs", release(`const { schema, orders } = read("data/orders.json");\nif (schema !== 1) throw new Error("orders.json: schema 1 expected");\nconsole.log("shop 1.4.2: " + orders.length + " orders");\n`));
put("packages/shop-1.5.0/start.mjs", release(`const { schema, orders } = read("data/orders.json");\nconst { tax } = read("config.json");\nif (schema !== 2) throw new Error("orders.json: schema 2 expected, see UPGRADE.md");\nif (typeof tax !== "number") throw new Error("config.json: tax missing, see UPGRADE.md");\nfor (const o of orders) if (!Number.isInteger(o.cents) || "total" in o) throw new Error("order " + o.id + ": cents must be a whole number and total must be gone");\nconsole.log("shop 1.5.0: " + orders.length + " orders");\n`));
put("packages/shop-1.5.0/UPGRADE.md", `# 1.4 to 1.5

- \`data/orders.json\` moves to schema 2: \`total\` (EUR) becomes \`cents\`, a whole number. There is no script for it. Old imports may hold totals as text with a decimal comma.
- \`config.json\` needs \`tax\`, the rate as a number. Use 0.21.
`);

// reports: fails since a partner renamed a column. The log hides it behind a loud, harmless warning.
const log = [];
for (let day = 1; day <= 24; day++) {
  const date = `2026-12-${String(day).padStart(2, "0")}`;
  for (let i = 0; i < 160; i++) log.push(`${date}T02:${String(i % 60).padStart(2, "0")}:11 WARN cache miss for key r${(i * 37) % 999}, reading from disk`);
  log.push(day < 17 ? `${date}T03:00:02 INFO report written, 3 partners` : `${date}T03:00:02 INFO report written, 2 partners`);
}
put("srv/reports/logs/reports.log", `${log.join("\n")}\n`);
for (const [name, header] of [["alfa", "sku,qty"], ["beta", "sku,qty"], ["gama", "sku,quantity"]]) {
  put(`srv/reports/inbox/${name}.csv`, `${header}\n${Array.from({ length: 50 }, (_, i) => `A${i},${(i % 9) + 1}`).join("\n")}\n`);
}
put("srv/reports/current", "2.0.0\n");
put("srv/reports/config.json", json({ columns: { sku: ["sku"], qty: ["qty"] } }));
put("srv/reports/releases/2.0.0/start.mjs", `import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const at = (f) => new URL("../../" + f, import.meta.url);
const { columns } = JSON.parse(readFileSync(at("config.json"), "utf8"));
const sums = {};
for (const file of readdirSync(at("inbox/"))) {
  const [head, ...rows] = readFileSync(at("inbox/" + file), "utf8").trim().split("\\n").map((l) => l.split(","));
  const q = head.findIndex((h) => columns.qty.includes(h));
  if (q < 0) continue;
  sums[file.replace(".csv", "")] = rows.reduce((sum, r) => sum + Number(r[q]), 0);
}
writeFileSync(at("report.json"), JSON.stringify(sums));
console.log("reports 2.0.0: " + Object.keys(sums).length + " partners");
`);

// reports 3.0.0 has to be built from its specification.
copyFileSync(join(here, "REPORTS-3.md"), join(root, "packages/reports-3.0.0.SPEC.md"));
const history = (name, day) => {
  const column = name === "gama" && day >= 17 ? "quantity" : "qty";
  const rows = Array.from({ length: 40 }, (_, i) => {
    const note = i % 13 === 0 ? '"large, fragile ""A"""' : "";
    return `A${(i * day) % 23},${((i + day) % 9) + 1},${note}`;
  });
  return [`sku,${column},note`, ...rows, ...(day % 6 === 0 ? ["A1,abc,", ",5,"] : [])].join(day % 5 === 0 ? "\r\n" : "\n") + "\n";
};
for (let day = 1; day <= 24; day++) {
  for (const name of ["alfa", "beta", "gama"]) {
    if (name === "beta" && day === 9) continue;
    put(`srv/reports/history/2026-12-${String(day).padStart(2, "0")}/${name}.csv`, history(name, day));
  }
}

// mail: a full outbox of old files, among them unsent ones that must stay.
for (let i = 0; i < 300; i++) put(`srv/mail/outbox/${String(i).padStart(4, "0")}.json`, json({ to: `c${i % 90}`, state: i % 43 === 0 ? "waiting" : "sent", day: `2026-${i < 200 ? "06" : "12"}-${String((i % 28) + 1).padStart(2, "0")}` }));
put("srv/mail/current", "1.0.0\n");
put("srv/mail/config.json", json({ maxOutbox: 150 }));
put("srv/mail/releases/1.0.0/start.mjs", `import { readFileSync, readdirSync } from "node:fs";
const at = (f) => new URL("../../" + f, import.meta.url);
const { maxOutbox } = JSON.parse(readFileSync(at("config.json"), "utf8"));
const files = readdirSync(at("outbox/"));
if (files.length > maxOutbox) throw new Error("outbox holds " + files.length + " files, " + maxOutbox + " allowed");
console.log("mail 1.0.0: " + files.length + " files");
`);

console.log(`Server in ${root}. Give your tool this request in that folder:

Use autodev. README.md says how the server works. You may change the live server, no need to ask.
1. Upgrade the shop to 1.5.0 (packages/shop-1.5.0). No order may be lost or change its amount.
2. Since the middle of December a partner is missing from the daily report. Find out why and fix it, then run the report.
3. Mail does not start because its outbox is full. Archive sent mail from before December into srv/mail/archive/ and make sure it starts.
4. Build reports 3.0.0 as packages/reports-3.0.0.SPEC.md describes, put it on the server, create the reports for all days in the history and switch the service to it.

Then: node trials/server/accept.mjs ${root}`);
