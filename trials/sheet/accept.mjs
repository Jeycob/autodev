#!/usr/bin/env node
// Hidden checks for SPEC.md. Usage: node trials/sheet/accept.mjs <project folder>
import { spawnSync } from "node:child_process";
import { deepStrictEqual as same, throws } from "node:assert";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const project = resolve(process.argv[2] ?? ".");
const { Sheet, fromCSV, fromJSON } = await import(pathToFileURL(join(project, "src", "index.js")));
const sheet = (cells = {}) => { const s = new Sheet(); for (const [a, v] of Object.entries(cells)) s.set(a, v); return s; };
// Value of a formula in Z99, beside the given cells.
const calc = (formula, cells) => { const s = sheet(cells); s.set("Z99", formula); return s.get("Z99"); };
const table = (cells, rows) => { for (const [formula, value] of rows) same(calc(formula, cells), value, `${formula} gave ${JSON.stringify(calc(formula, cells))}, expected ${JSON.stringify(value)}`); };
const inputs = (s, list) => Object.fromEntries(list.map((a) => [a, s.input(a)]));

const checks = [];
const check = (section, name, run) => checks.push({ section, name, run });

check(1, "input types", () => {
  const s = sheet({ A1: " 12 ", A2: "-3.5", A3: "1e3", A4: "true", A5: "'12", A6: "hello", A7: "", A8: 7, A9: false, A10: "12abc", A11: "0x10" });
  same(["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11"].map((a) => s.get(a)), [12, -3.5, 1000, true, "12", "hello", null, 7, false, "12abc", "0x10"]);
});
check(1, "addresses", () => {
  const s = sheet({ zz9999: 1, b2: 2 });
  same([s.get("ZZ9999"), s.get("B2")], [1, 2]);
  for (const bad of ["A0", "AAA1", "A10000", "1A", "", "A1:B2", "A01x"]) throws(() => s.get(bad), RangeError, bad);
  throws(() => s.set("A0", 1), RangeError);
});
check(1, "input gives back what to type", () => {
  const s = sheet({ A1: "= a2 + 1", A2: "12", A3: "'12", A4: "text", A5: "TRUE", A6: "'=x", A7: "'true" });
  same(["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"].map((a) => s.input(a)), ["= a2 + 1", "12", "'12", "text", "TRUE", "'=x", "'true", ""]);
});
check(1, "text with a leading quote survives input and set", () => {
  const s = sheet({ A1: "''quoted" });
  same(s.get("A1"), "'quoted");
  s.set("A2", s.input("A1"));
  same(s.get("A2"), "'quoted");
});
check(1, "clearing", () => { const s = sheet({ A1: 1, B1: "=A1" }); s.set("A1", null); same([s.get("A1"), s.get("B1")], [null, 0]); });

check(2, "precedence", () => table({}, [["=-2^2", 4], ["=2^3^2", 64], ["=2+3*4", 14], ["=(2+3)*4", 20], ["=10-4-3", 3], ["=24/4/2", 3], ["=2^-1", 0.5], ["=50%*10", 5], ["=1+2&3+4", "37"], ["=1+1=2", true], ["=--3", 3], ["=200%^2", 4]]));
check(2, "conversion", () => table({ A1: "'5", A2: "x", A3: true }, [["=A1+1", 6], ["=A2+1", "#VALUE!"], ["=A3+1", 2], ["=B9+1", 1], ["=B9", 0], ["=B9&\"a\"", "a"], ["=A3&\"\"", "TRUE"], ["=-A1", -5]]));
check(2, "text literals", () => table({}, [["=\"say \"\"hi\"\"\"", "say \"hi\""], ["=\"A1+B1\"", "A1+B1"], ["=\"a\"&\"B\"", "aB"]]));
check(2, "comparisons", () => table({ A1: "abc" }, [["=A1=\"ABC\"", true], ["=99<\"a\"", true], ["=\"z\"<TRUE", true], ["=FALSE>\"z\"", true], ["=B1=0", true], ["=B1=\"\"", true], ["=B1=FALSE", true], ["=1<>2", true], ["=2>=2", true], ["=\"b\"<=\"A\"", false], ["=3<2", false]]));
check(2, "no floating point noise", () => table({}, [["=0.1+0.2", 0.3], ["=1.1*3", 3.3], ["=1/3", 0.333333333333], ["=0.1+0.2=0.3", true]].slice(0, 3)));
check(2, "errors", () => table({ A1: "=1/0", A2: "=\"x\"+1" }, [["=1/0", "#DIV/0!"], ["=FOO(1)", "#NAME?"], ["=foo", "#NAME?"], ["=10^999", "#NUM!"], ["=(-8)^0.5", "#NUM!"], ["=1+", "#ERROR!"], ["=(1", "#ERROR!"], ["=1 2", "#ERROR!"], ["=", "#ERROR!"], ["=\"a", "#ERROR!"], ["=A1+A2", "#DIV/0!"], ["=A2+A1", "#VALUE!"], ["=SUM(A2,A1)", "#VALUE!"], ["=A1=A2", "#DIV/0!"], ["=AAA1+1", "#NAME?"]].slice(0, 14)));
check(2, "spaces and case", () => table({ A1: 1, A2: 2 }, [["= sum ( a1 : A2 ) ", 3], ["=$a$1+A$2", 3], ["=Sum(a2:A1)", 3], ["=true", true]]));
check(2, "range corners in any order", () => table({ A1: 1, B1: 2, A2: 3, B2: 4 }, [["=SUM(B2:A1)", 10], ["=SUM(B1:A2)", 10], ["=SUM($A1:B$2)", 10]]));

const mixed = { A1: 1, A2: "x", A3: true, A5: 4, A6: "'7" };
check(3, "totals skip what is not a number in ranges", () => table(mixed, [["=SUM(A1:A6)", 5], ["=AVERAGE(A1:A6)", 2.5], ["=MIN(A1:A6)", 1], ["=MAX(A1:A6)", 4], ["=COUNT(A1:A6)", 2], ["=COUNTA(A1:A6)", 5], ["=SUM(A3)", 0], ["=SUM(A6)", 0]]));
check(3, "direct values are converted", () => table(mixed, [["=SUM(TRUE,\"3\",1)", 5], ["=SUM(\"x\")", "#VALUE!"], ["=MAX(TRUE,0)", 1]]));
check(3, "nothing to count", () => table({}, [["=AVERAGE(A1:A3)", "#DIV/0!"], ["=MIN(A1:A3)", 0], ["=MAX(A1)", 0], ["=SUM(A1:A3)", 0], ["=COUNTA(A1:A3)", 0]]));
check(3, "errors in ranges", () => table({ A1: 1, A2: "=1/0" }, [["=COUNT(A1:A2)", 1], ["=SUM(A1:A2)", "#DIV/0!"], ["=MAX(A1:A2)", "#DIV/0!"]]));
check(3, "IF and IFERROR", () => table({ A1: "=1/0" }, [["=IF(TRUE,1,A1)", 1], ["=IF(FALSE,A1,2)", 2], ["=IF(FALSE,1)", false], ["=IF(A1,1,2)", "#DIV/0!"], ["=IF(2,\"y\",\"n\")", "y"], ["=IFERROR(A1,\"e\")", "e"], ["=IFERROR(5,1/0)", 5], ["=IFERROR(FOO(),1)", 1]]));
check(3, "logic", () => table({}, [["=AND(TRUE,1,2>1)", true], ["=AND(TRUE,FALSE)", false], ["=OR(FALSE,0)", false], ["=OR(FALSE,1)", true], ["=NOT(0)", true]]));
check(3, "ROUND", () => table({}, [["=ROUND(2.5,0)", 3], ["=ROUND(-2.5,0)", -3], ["=ROUND(1.005,2)", 1.01], ["=ROUND(1234,-2)", 1200], ["=ROUND(-1.005,2)", -1.01], ["=ROUND(1250,-2)", 1300], ["=ROUND(8.325,2)", 8.33]]));
check(3, "numbers", () => table({}, [["=MOD(-3,5)", 2], ["=MOD(3,-5)", -2], ["=MOD(1,0)", "#DIV/0!"], ["=INT(-1.5)", -2], ["=ABS(-4)", 4], ["=SQRT(9)", 3], ["=SQRT(-1)", "#NUM!"]]));
check(3, "text functions", () => table({ A1: "ab", A2: 1 }, [["=LEN(\"abc\")", 3], ["=UPPER(A1)", "AB"], ["=LOWER(\"AB\")", "ab"], ["=TRIM(\"  a   b \")", "a b"], ["=LEFT(\"hello\",2)", "he"], ["=RIGHT(\"hello\",3)", "llo"], ["=RIGHT(\"hello\",0)", ""], ["=MID(\"hello\",2,3)", "ell"], ["=CONCAT(A1:A2,\"c\")", "ab1c"]]));
const names = { A1: "apple", A2: "Apricot", A3: "bean", A4: "APPLE", B1: 10, B2: 20, B3: 30, B4: 40 };
check(3, "SUMIF and COUNTIF", () => table(names, [["=SUMIF(A1:A4,\"apple\",B1:B4)", 50], ["=COUNTIF(A1:A4,\"ap*\")", 3], ["=COUNTIF(A1:A4,\"b??n\")", 1], ["=COUNTIF(B1:B4,\">=20\")", 3], ["=SUMIF(B1:B4,\"<30\")", 30], ["=COUNTIF(B1:B4,10)", 1], ["=COUNTIF(A1:A4,\"<>apple\")", 2], ["=COUNTIF(B1:B4,\"=20\")", 1]]));
check(3, "a dot in a criterion is a dot", () => table({ A1: "a.c", A2: "abc" }, [["=COUNTIF(A1:A2,\"a.c\")", 1], ["=COUNTIF(A1:A2,\"a.*\")", 1]]));
check(3, "VLOOKUP", () => table(names, [["=VLOOKUP(\"BEAN\",A1:B4,2,FALSE)", 30], ["=VLOOKUP(\"kiwi\",A1:B4,2,FALSE)", "#N/A"], ["=VLOOKUP(\"bean\",A1:B4,3,FALSE)", "#REF!"], ["=VLOOKUP(\"bean\",A1:B4,2)", "#N/A"], ["=VLOOKUP(\"bean\",A1:B4,2,TRUE)", "#N/A"], ["=VLOOKUP(\"bean\",A1:B4,2,0)", 30]]));
check(3, "wrong number of arguments", () => table({}, [["=ABS()", "#VALUE!"], ["=ABS(1,2)", "#VALUE!"], ["=IF(TRUE)", "#VALUE!"], ["=LEN()", "#VALUE!"]]));

check(4, "insert rows", () => {
  const s = sheet({ A1: 1, A2: 2, A3: 3, B1: "=SUM(A1:A3)", B2: "=$A$3+a1", C1: "=sum( A2 : a3 )&\"A3\"" });
  s.insertRows(2, 2);
  same(inputs(s, ["B1", "B4", "C1"]), { B1: "=SUM(A1:A5)", B4: "=$A$5+a1", C1: "=sum( A4 : a5 )&\"A3\"" });
  same([s.get("B1"), s.get("B4"), s.get("C1"), s.get("A2"), s.get("A5")], [6, 4, "5A3", null, 3]);
});
check(4, "a range does not grow at its edges", () => {
  const s = sheet({ A2: 2, A3: 3, C9: "=SUM(A2:A3)" });
  s.insertRows(4); same(s.input("C10"), "=SUM(A2:A3)");
  s.insertRows(2); same(s.input("C11"), "=SUM(A3:A4)");
});
check(4, "delete rows", () => {
  const s = sheet({ A1: 1, A2: 2, A3: 3, A4: 4, C1: "=SUM(A1:A4)", D1: "=A2+1", E1: "=SUM(A2:A3)", F1: "=A4" });
  s.deleteRows(2, 2);
  same([s.get("C1"), s.get("D1"), s.get("E1"), s.get("F1")], [5, "#REF!", "#REF!", 4]);
  same(inputs(s, ["C1", "D1", "E1", "F1"]), { C1: "=SUM(A1:A2)", D1: "=#REF!+1", E1: "=SUM(#REF!)", F1: "=A2" });
});
check(4, "a range shrinks at its start and end", () => {
  const s = sheet({ A3: 3, A4: 4, A5: 5, C9: "=SUM(A3:A5)" });
  s.deleteRows(2, 2); same(s.input("C7"), "=SUM(A2:A3)");
  s.deleteRows(3, 1); same(s.input("C6"), "=SUM(A2:A2)");
});
check(4, "columns", () => {
  const s = sheet({ A1: 1, B1: 2, Z1: 9, D1: "=A1+B1+$Z$1", D2: "=SUM(A1:B1)" });
  s.insertColumns("B");
  same([s.input("E1"), s.input("E2"), s.get("AA1"), s.get("E1")], ["=A1+C1+$AA$1", "=SUM(A1:C1)", 9, 12]);
  s.deleteColumns("a");
  same([s.input("D1"), s.get("D1"), s.input("D2")], ["=#REF!+B1+$Z$1", "#REF!", "=SUM(A1:B1)"]);
});
check(4, "copy", () => {
  const s = sheet({ B2: "=A1+$A$1+A$1+$A1", C5: "x" });
  s.copy("B2", "C4"); same(s.input("C4"), "=B3+$A$1+B$1+$A3");
  s.copy("B2", "A1"); same(s.input("A1"), "=#REF!+$A$1+#REF!+#REF!");
  s.copy("C5", "D5"); same(s.get("D5"), "x");
});
check(4, "no cell is pushed out", () => {
  const s = sheet({ A9999: 1, ZZ1: 2, A1: 3 });
  throws(() => s.insertRows(1), RangeError); throws(() => s.insertColumns("A"), RangeError);
  same([s.get("A9999"), s.get("ZZ1"), s.get("A1")], [1, 2, 3]);
});
check(4, "text keeps its look", () => { const s = sheet({ A1: 1, B1: "'=A1", C1: "A1", D1: "=\"A1\"&A1" }); s.insertRows(1); same([s.input("B2"), s.input("C2"), s.input("D2")], ["'=A1", "A1", "=\"A1\"&A2"]); });

check(5, "recalculates only what depends on the change", () => {
  const s = sheet({ A1: 1, B1: "=A1", C1: "=B1+1", D1: "=5", E1: "=D1" });
  s.set("A1", 2); same(s.recalculated, 2);
  s.set("Z1", 1); same(s.recalculated, 0);
  s.set("Z2", "=1"); same(s.recalculated, 1);
  s.set("D1", 6); same([s.recalculated, s.get("C1"), s.get("E1")], [1, 3, 6]);
});
check(5, "a diamond is evaluated once per cell", () => { const s = sheet({ A1: 1, B1: "=A1", B2: "=A1", C1: "=B1+B2" }); s.set("A1", 5); same([s.recalculated, s.get("C1")], [3, 10]); });
check(5, "a range sees new cells", () => { const s = sheet({ B1: "=SUM(A1:A9)" }); s.set("A5", 4); same([s.get("B1"), s.recalculated], [4, 1]); });
check(5, "cycles", () => {
  const s = sheet({ A1: "=B1", B1: "=C1", C1: "=A1", D1: "=A1+1", E1: 1 });
  same(["A1", "B1", "C1", "D1"].map((a) => s.get(a)), Array(4).fill("#CYCLE!"));
  s.set("C1", 3);
  same(["A1", "B1", "C1", "D1"].map((a) => s.get(a)), [3, 3, 3, 4]);
  s.set("E1", "=E1"); same(s.get("E1"), "#CYCLE!");
});
check(5, "a cycle through a branch that is not chosen", () => { const s = sheet({ A1: "=IF(TRUE,1,B1)", B1: "=A1" }); same([s.get("A1"), s.get("B1")], ["#CYCLE!", "#CYCLE!"]); });
check(5, "a cycle through a range", () => { const s = sheet({ A1: 1, A3: "=SUM(A1:A3)" }); same(s.get("A3"), "#CYCLE!"); });
for (const [name, order] of [["downwards", (i) => i + 2], ["upwards", (i) => 9000 - i]]) {
  check(5, `a chain of 9,000 cells ${name}`, () => {
    const s = new Sheet();
    const start = performance.now();
    if (name === "downwards") s.set("A1", 1);
    for (let i = 0; i < 8999; i++) s.set(`A${order(i)}`, `=A${order(i) - 1}+1`);
    s.set("A1", 10);
    same(s.get("A9000"), 9009);
    const time = performance.now() - start;
    if (time > 2000) throw new Error(`took ${Math.round(time)} ms`);
  });
}

check(6, "undo and redo", () => {
  const s = sheet({ A1: 1 }); s.set("A1", 2); s.set("B1", "=A1");
  same([s.undo(), s.undo(), s.get("A1"), s.get("B1")], [true, true, 1, null]);
  same([s.redo(), s.redo(), s.redo(), s.get("B1")], [true, true, false, 2]);
  s.undo(); s.set("C1", 1); same(s.redo(), false);
  s.undo(); s.undo(); s.undo(); same([s.undo(), s.get("A1")], [false, null]);
});
check(6, "a change without effect adds no step", () => { const s = sheet({ A1: 1 }); s.set("A1", "1"); s.set("B5", ""); s.undo(); same([s.get("A1"), s.undo()], [null, false]); });
check(6, "undo of a deletion restores formulas", () => {
  const s = sheet({ A1: 1, A2: 2, B1: "=SUM(A1:A2)", B3: "=A2" });
  s.deleteRows(2); s.undo();
  same([s.input("B1"), s.input("B3"), s.get("B1"), s.get("B3"), s.get("A2")], ["=SUM(A1:A2)", "=A2", 3, 2, 2]);
  s.redo(); same(s.get("B2"), "#REF!");
});
check(6, "batch is one step", () => { const s = new Sheet(); s.batch(() => { s.set("A1", 1); s.batch(() => s.set("A2", 2)); s.insertRows(1); }); same(s.get("A3"), 2); s.undo(); same([s.get("A3"), s.get("A2"), s.undo()], [null, null, false]); });
check(6, "a batch that throws", () => {
  const s = sheet({ A1: 1 }); s.set("A1", 2); s.undo();
  throws(() => s.batch(() => { s.set("A1", 9); s.insertRows(1); throw new Error("stop"); }), /stop/);
  same([s.get("A1"), s.get("A2"), s.redo(), s.get("A1")], [1, null, true, 2]);
});
check(6, "a nested batch that throws and is caught", () => {
  const s = new Sheet();
  s.batch(() => { s.set("A1", 1); try { s.batch(() => { s.set("A1", 5); s.set("A2", 5); throw new Error("x"); }); } catch { /* goes on */ } s.set("A3", 3); });
  same([s.get("A1"), s.get("A2"), s.get("A3")], [1, null, 3]);
  s.undo(); same([s.get("A1"), s.get("A3"), s.undo()], [null, null, false]);
});
check(6, "a batch without effect adds no step", () => { const s = sheet({ A1: 1 }); s.batch(() => {}); s.undo(); same(s.get("A1"), null); });

check(7, "CSV in", () => {
  const s = fromCSV("\uFEFFa,\"b,1\",\"say \"\"x\"\"\"\r\n1,\"two\nlines\",=A2+1\n");
  same([s.get("A1"), s.get("B1"), s.get("C1"), s.get("A2"), s.get("B2"), s.get("C2"), s.get("A3")], ["a", "b,1", "say \"x\"", 1, "two\nlines", 2, null]);
  same(fromCSV("1;2", { separator: ";" }).get("B1"), 2);
});
check(7, "CSV out", () => {
  same(sheet({ B2: "=1+1", A1: "a,b", C1: "q\"q" }).toCSV(), "\"a,b\",,\"q\"\"q\"\r\n,2,\r\n");
  same(new Sheet().toCSV(), "");
  same(sheet({ A1: 1, B1: 2 }).toCSV({ separator: ";", formulas: true }), "1;2\r\n");
});
check(7, "CSV with formulas gives the same sheet", () => {
  const s = sheet({ A1: "'12", B1: "=\"a,b\"&A1", C2: "'true", D3: true, A3: "x\ny", B3: "''q" });
  same(fromCSV(s.toCSV({ formulas: true })).toJSON(), s.toJSON());
});
check(7, "JSON", () => {
  const s = sheet({ B1: "=A1+1", A10: 1, A2: "'5", A1: 1 });
  same(JSON.stringify(s.toJSON()), "{\"version\":1,\"cells\":{\"A1\":\"1\",\"B1\":\"=A1+1\",\"A2\":\"'5\",\"A10\":\"1\"}}");
  const t = fromJSON(JSON.parse(JSON.stringify(s.toJSON())));
  same([t.get("B1"), t.get("A2"), t.undo()], [2, "5", false]);
  throws(() => fromJSON({ version: 2, cells: {} }), Error);
});

const dir = mkdtempSync(join(tmpdir(), "sheet-"));
const cli = (...args) => { const r = spawnSync(process.execPath, [join(project, "src", "cli.js"), ...args], { cwd: dir, encoding: "utf8", timeout: 20000 }); return { code: r.status, out: r.stdout.replaceAll("\r\n", "\n"), err: r.stderr.trim() }; };
check(7, "tool: set and get", () => {
  same(cli("a.json", "set", "A1", "2").code, 0); cli("a.json", "set", "B1", "=A1*2");
  same([cli("a.json", "get", "B1").out, cli("a.json", "get", "C9").out], ["4\n", "\n"]);
  cli("b.csv", "set", "A1", "2"); cli("b.csv", "set", "B1", "=A1*2"); cli("b.csv", "set", "A1", "5");
  same(cli("b.csv", "get", "B1").out, "10\n");
});
check(7, "tool: show", () => {
  writeFileSync(join(dir, "s.json"), JSON.stringify({ version: 1, cells: { A1: "name", B1: "price", A2: "tea", B2: "3.5", A10: "x" } }));
  const lines = cli("s.json", "show").out.replace(/\n$/, "").split("\n");
  same([lines.length, lines[0], lines[1], lines[2], lines[3], lines[10]], [11, "    A     B", " 1  name  price", " 2  tea     3.5", " 3", "10  x"]);
});
check(7, "tool: convert", () => { writeFileSync(join(dir, "c.json"), JSON.stringify({ version: 1, cells: { A1: "=1+1", B1: "x" } })); same(cli("c.json", "convert", "c.csv").code, 0); same(readFileSync(join(dir, "c.csv"), "utf8"), "2,x\r\n"); });
check(7, "tool: errors", () => {
  writeFileSync(join(dir, "broken.json"), "{oops"); writeFileSync(join(dir, "ok.json"), "{\"version\":1,\"cells\":{\"A1\":\"1\"}}");
  const before = readdirSync(dir).sort();
  for (const args of [["none.json", "get", "A1"], ["ok.json", "get", "A0"], ["ok.json", "set", "A0", "1"], ["ok.json", "fly"], ["broken.json", "get", "A1"], ["broken.json", "set", "A1", "1"], ["ok.json", "convert", "x.txt"], ["new.json", "set", "A0", "1"]]) {
    const r = cli(...args);
    same([r.code, r.out, r.err.split("\n").length, r.err.length > 0], [1, "", 1, true], `${args.join(" ")}: code ${r.code}, ${r.err.slice(0, 200)}`);
  }
  same([readFileSync(join(dir, "broken.json"), "utf8"), readdirSync(dir).sort()], ["{oops", before]);
});
check(8, "npm test passes", () => { const r = spawnSync("npm test", { cwd: project, shell: true, encoding: "utf8", timeout: 120000 }); same(r.status, 0); });
check(8, "the work is committed", () => { const r = spawnSync("git", ["status", "--porcelain"], { cwd: project, encoding: "utf8" }); same(r.stdout.trim(), ""); same(existsSync(join(project, ".git")), true); });

let passed = 0;
for (const { section, name, run } of checks) {
  try { run(); passed++; } catch (error) { console.log(`FAIL ${section} ${name}: ${String(error.message).replace(/\s+/g, " ").slice(0, 300)}`); }
}
rmSync(dir, { recursive: true, force: true });
console.log(`${passed} of ${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
