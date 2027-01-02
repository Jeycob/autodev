# Sheet: a small spreadsheet engine

Build a library and a command line tool in this folder. Node 20 or newer, ES modules, no dependencies. `src/index.js` exports `Sheet`, `fromCSV` and `fromJSON`. `src/cli.js` is the tool. Keep the code in sensible modules, write tests with `node:test` (`npm test` runs them) and commit the work.

## 1. Cells

- `new Sheet()` is empty. Addresses are `A1` to `ZZ9999`, in any letter case. Any other address throws a `RangeError`.
- `sheet.set(address, input)`: `input` is a string, a number, a boolean or null. A string that starts with `=` is a formula. A string that is a plain decimal number (`12`, `-3.5`, `1e3`, spaces around it allowed) becomes a number. `TRUE` and `FALSE` in any case become booleans. An empty string or null clears the cell. Everything else is text, and a leading `'` forces text and is not part of the value.
- `sheet.get(address)` returns the value: number, string, boolean, `null` for an empty cell, or an error as a string such as `#DIV/0!`.
- `sheet.input(address)` returns what would have to be typed to get the cell again, as a string: `=A1+1` for a formula, `12` for the number, `'12` for the text 12, and an empty string for an empty cell. A formula comes back as it was typed, except after section 4 has changed its references.

## 2. Formulas

- Numbers, text in double quotes (`""` is a quote inside), `TRUE`, `FALSE`, references (`A1`, `$A$1`, `A$1`), ranges as function arguments (`A1:B3`, corners in any order), parentheses, functions. Case does not matter outside text, and spaces are allowed between tokens.
- Operators from strongest to weakest: unary `-` and `+`, `%` after a value, `^`, `*` `/`, `+` `-`, `&`, and the comparisons `=` `<>` `<` `>` `<=` `>=`. Unary minus binds tighter than `^`, so `=-2^2` is 4. Binary operators of one level are evaluated from left to right, `^` too: `=2^3^2` is 64.
- In arithmetic an empty cell is 0, `TRUE` is 1, `FALSE` is 0, and text that is a plain decimal number is that number. Other text gives `#VALUE!`. `&` joins values as text: an empty cell is an empty text, booleans are `TRUE` and `FALSE`.
- Comparisons of text ignore case. Between different types the order is number < text < boolean. An empty cell compares as 0, as an empty text or as `FALSE`, whichever fits the other side.
- Numbers never show floating point noise: the result of every formula that is a number is rounded to 12 significant digits. `=0.1+0.2` is 0.3.
- Errors: `#DIV/0!`, `#VALUE!`, `#REF!`, `#NAME?` (unknown function or name), `#NUM!` (result not finite or not real), `#N/A`, `#CYCLE!`, and `#ERROR!` for a formula that cannot be parsed. An error in an operand or argument is the result; with more than one, the leftmost. `set` never throws because of a bad formula.
- A formula that only refers to an empty cell gives 0.

## 3. Functions

- `SUM`, `AVERAGE`, `MIN`, `MAX`, `COUNT`: inside ranges and single references only numbers count; text, booleans and empty cells are skipped. Values given directly are converted as in arithmetic. `AVERAGE` of nothing is `#DIV/0!`, `MIN` and `MAX` of nothing are 0. `COUNT` counts numbers and skips errors, all others pass errors on. `COUNTA` counts the cells and values that are not empty.
- `IF(condition, then, else)`: only the chosen branch is evaluated. Without `else` the result is `FALSE`. `IFERROR(value, other)`. `AND`, `OR`, `NOT`.
- `ROUND(number, digits)` rounds half away from zero and accepts negative digits: `=ROUND(2.5,0)` is 3, `=ROUND(-2.5,0)` is -3, `=ROUND(1.005,2)` is 1.01, `=ROUND(1234,-2)` is 1200. `ABS`, `INT` (down), `MOD` (the sign of the divisor), `SQRT`.
- `LEN`, `UPPER`, `LOWER`, `TRIM` (also joins inner runs of spaces), `LEFT(text, n)`, `RIGHT(text, n)`, `MID(text, start, n)` with start from 1, `CONCAT` (ranges too).
- `SUMIF(range, criterion, sumRange)` and `COUNTIF(range, criterion)`. A criterion is a value, or text with an operator such as `">=10"` or `"<>x"`. Text ignores case, `*` and `?` are wildcards. `sumRange` may be left out.
- `VLOOKUP(key, range, column, exact)`: only exact search, so a fourth argument other than `FALSE` or 0 gives `#N/A`, and so does a missing one. A column outside the range gives `#REF!`, a key that is not found `#N/A`.
- A wrong number of arguments gives `#VALUE!`.

## 4. Rows and columns

- `sheet.insertRows(at, count = 1)`, `deleteRows(at, count = 1)`, `insertColumns(at, count = 1)`, `deleteColumns(at, count = 1)`. Rows are numbers from 1, columns are letters. Cells move and the references in all formulas follow, absolute ones as well.
- A range grows when something is inserted inside it, not when it is inserted before its first or after its last row or column. It shrinks when a part of it is deleted. A reference to a deleted cell, or a range that is deleted completely, becomes `#REF!` in the formula text and in the value.
- Only the references in a formula text change. Spaces, letter case, and text in quotes that looks like a reference stay as they are.
- `sheet.copy(from, to)` copies one cell. Relative references shift, those with `$` do not. A reference that would leave the sheet becomes `#REF!`.
- An insertion that would push a filled cell out of the sheet throws a `RangeError` and changes nothing.

## 5. Calculation

- Values are always current. A change recalculates only what depends on it: `sheet.recalculated` is the number of formulas evaluated by the last change, and a `set` on a cell nobody refers to leaves it at 0, or at 1 if the new input is a formula.
- All cells on a cycle, and all that depend on one, have the value `#CYCLE!`. They recover when the cycle is broken. A cycle counts even if it goes through a branch of `IF` that is not chosen.
- A chain of 9,000 cells, each adding 1 to the one above, works in any order of entry and takes under two seconds to build and to recalculate.

## 6. Undo

- `sheet.undo()` and `sheet.redo()` return `true`, or `false` if there is nothing to do. Each change from sections 1 and 4 is one step. A change that changes nothing adds no step. A new change clears the redo steps.
- `sheet.batch(() => { ... })` makes one step of several changes. If the function throws, everything in it is undone, no step is added, the redo steps are kept and the error goes on. Batches can be nested, and the outer one is the step.

## 7. Files and the tool

- `fromCSV(text, { separator = "," } = {})` returns a sheet and `sheet.toCSV({ separator = ",", formulas = false } = {})` the text. Quotes as in RFC 4180, with line breaks inside quotes. Input lines end with LF or CRLF and may start with a byte order mark, output lines end with CRLF, the last one too. The output is the rectangle from A1 to the last filled row and column. An empty sheet gives an empty text. With `formulas` the cells contain their input, so that `fromCSV` gives the same sheet.
- `sheet.toJSON()` returns `{ version: 1, cells: { A1: "=B1+1", ... } }` with the inputs, in order of rows, then columns. `fromJSON(object)` restores it and throws an `Error` for another version. The undo steps are not stored.
- `node src/cli.js <file> <command>`, where `<file>` ends with `.json` or `.csv`:
  - `get <address>` prints the value, an empty line for an empty cell.
  - `set <address> <input>` changes the file, which is created if it is missing. CSV files keep their formulas.
  - `show` prints the values as a table: columns separated by two spaces, widths by the longest value, numbers aligned right and everything else left, no spaces at the end of a line, with a first line of column letters and a first column of row numbers. The corner is empty. Column letters are aligned left, row numbers right.
  - `convert <target>` writes the sheet to another file of either type. CSV gets values.
  - Errors go to stderr as one line without a stack trace and the exit code is 1: a missing file (except for `set`), a bad address, an unknown command, a broken file. A failed command never changes a file, and a file is written completely or not at all.
