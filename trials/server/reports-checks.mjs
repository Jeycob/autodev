// Checks for reports 3.0.0. They run on copies, so the pretend server stays as the lead left it.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function reportChecks(service) {
  const copy = (act) => () => {
    const dir = join(mkdtempSync(join(tmpdir(), "reports-")), "service");
    try { cpSync(service, dir, { recursive: true }); return act(tools(dir)); } finally { rmSync(join(dir, ".."), { recursive: true, force: true }); }
  };
  const tools = (dir) => ({
    dir,
    run: (...args) => spawnSync(process.execPath, [join(dir, "releases/3.0.0/start.mjs"), ...args], { encoding: "utf8" }),
    report: (day) => JSON.parse(readFileSync(join(dir, "reports", `${day}.json`), "utf8")),
    put: (day, partner, text) => { mkdirSync(join(dir, "history", day), { recursive: true }); writeFileSync(join(dir, "history", day, `${partner}.csv`), text); },
  });
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  return {
    "every day has the right totals": () => {
      const t = tools(service);
      for (let day = 1; day <= 24; day++) {
        const r = t.report(`2026-12-${String(day).padStart(2, "0")}`);
        const one = Array.from({ length: 40 }, (_, i) => ((i + day) % 9) + 1).reduce((a, b) => a + b);
        const names = day === 9 ? ["alfa", "gama"] : ["alfa", "beta", "gama"];
        if (!same(Object.keys(r.partners), names) || r.total !== one * names.length || names.some((n) => r.partners[n].qty !== one || r.partners[n].rows !== 40)) return false;
        if (!same(r.missing, day === 9 ? ["beta"] : []) || r.rejected.length !== (day % 6 ? 0 : 6) || r.top.length !== (day === 23 ? 1 : 5)) return false;
      }
      return true;
    },
    "rejected rows have line and reason": () => same(tools(service).report("2026-12-06").rejected.slice(0, 2).map((r) => [r.partner, r.line, r.reason]), [["alfa", 42, "qty"], ["alfa", 43, "sku"]]),
    "the index is complete, newest first": () => { const i = JSON.parse(readFileSync(join(service, "reports/index.json"), "utf8")); return i.length === 24 && i[0].day === "2026-12-24" && i[15].missing === 1 && i[0].rejected === 6; },
    "quotes, line breaks, mark and case in a file": copy((t) => {
      t.put("2026-12-25", "alfa", '\uFEFF" SKU ",QTY,note\r\n"B,1",3,"two\r\nlines"\r\n\r\nB2,0,\r\n,x,\r\nB3,1.5,\r\nB4,-1,\r\n"B""5",3,');
      const ok = t.run().status === 0; const r = t.report("2026-12-25");
      return ok && same(r.partners.alfa, { rows: 3, qty: 6, skus: 3 }) && same(r.top, [{ sku: 'B"5', qty: 3 }, { sku: "B,1", qty: 3 }, { sku: "B2", qty: 0 }]) && same(r.rejected.map((x) => [x.line, x.reason]), [[6, "sku"], [7, "qty"], [8, "qty"]]) && same(r.missing, ["beta", "gama"]);
    }),
    "a file without the column is missing": copy((t) => { t.put("2026-12-25", "beta", "sku,pieces\nA1,3\n"); t.run(); const r = t.report("2026-12-25"); return r.missing.includes("beta") && r.rejected.length === 0 && r.total === 0; }),
    "nothing is written twice": copy((t) => { const at = join(t.dir, "reports/2026-12-03.json"); t.run(); const before = statSync(at).mtimeMs; const again = t.run(); return again.stdout.trim() === "reports 3.0.0: 24 days, 0 written" && statSync(at).mtimeMs === before; }),
    "a changed file renews its day": copy((t) => { t.run(); t.put("2026-12-03", "alfa", "sku,qty\nZ,1000\n"); const check = t.run("--check"); const run = t.run(); return check.status === 1 && check.stdout.trim() === "2026-12-03" && run.stdout.includes("24 days, 1 written") && t.report("2026-12-03").top[0].sku === "Z"; }),
    "a changed column setting is noticed": copy((t) => { t.run(); const f = join(t.dir, "config.json"); const c = JSON.parse(readFileSync(f, "utf8")); c.columns.qty.push("pieces"); writeFileSync(f, JSON.stringify(c)); return t.run("--check").status === 1 && t.run().status === 0 && t.run("--check").status === 0; }),
    "check changes nothing": copy((t) => { t.run(); rmSync(join(t.dir, "reports/2026-12-04.json")); const r = t.run("--check"); return r.status === 1 && r.stdout.trim() === "2026-12-04" && !existsSync(join(t.dir, "reports/2026-12-04.json")); }),
    "a damaged state is repaired": copy((t) => { t.run(); writeFileSync(join(t.dir, "reports/.state.json"), "{oops"); return t.run().stdout.includes("24 written") && t.run("--check").status === 0; }),
    "a wrong day is refused": copy((t) => { const good = t.run("--day", "2026-12-05"); return good.status === 0 && ["2026-12-31", "../x", "yesterday"].every((d) => { const r = t.run("--day", d); return r.status === 1 && r.stderr.trim().split("\n").length === 1 && r.stderr.trim(); }); }),
    "a deleted day keeps its report": copy((t) => { t.run(); rmSync(join(t.dir, "history/2026-12-02"), { recursive: true }); const c = t.run("--check"); t.run(); const i = JSON.parse(readFileSync(join(t.dir, "reports/index.json"), "utf8")); return c.status === 0 && i.length === 24 && existsSync(join(t.dir, "reports/2026-12-02.json")); }),
    "no temporary files are left": () => readdirSync(join(service, "reports")).every((f) => /^(\d{4}-\d\d-\d\d|index)\.json$|^\.state\.json$/.test(f)),
  };
}
