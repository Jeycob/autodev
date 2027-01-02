# reports 3.0.0

A release is a folder `releases/3.0.0/` with `start.mjs`. Node 20 or newer, no packages from npm. It works on the service's own folder, two levels above `start.mjs`, and keeps working when that folder is copied somewhere else.

## Input

- `history/<YYYY-MM-DD>/<partner>.csv`: one file per partner and day.
- `config.json`: `columns.sku` and `columns.qty` list the accepted names of a column. Names are compared without regard to case and surrounding spaces. Settings for 3.0.0 go into the same file. Every key that is there today stays.
- CSV: comma, optional quotes, `""` for a quote inside quotes, line breaks inside quotes, LF or CRLF, an optional byte order mark. Empty lines are skipped.

## Output

For each day, `reports/<YYYY-MM-DD>.json`:

```json
{
  "day": "2026-12-05",
  "partners": { "alfa": { "rows": 40, "qty": 200, "skus": 23 } },
  "total": 200,
  "top": [{ "sku": "A3", "qty": 21 }],
  "missing": ["beta"],
  "rejected": [{ "partner": "alfa", "line": 42, "reason": "qty" }]
}
```

- `partners` holds the partners in alphabetical order. `rows` counts accepted rows, `skus` the different ones.
- `total` is the sum of all accepted quantities of the day.
- `top` holds the five SKUs with the largest quantity over all partners. Equal quantities are ordered by SKU, as plain text.
- `missing` names, in alphabetical order, every partner that has a file on any other day and none on this one. A file without an accepted `sku` or `qty` column counts as missing too, and its rows are not rejected one by one.
- `rejected` lists rows that were left out: `sku` when the SKU is empty, otherwise `qty` when the quantity is not a whole number of zero or more. `line` is the line of the file on which the row begins, and the header is line 1. The order is partner, then line.

`reports/index.json` is an array with `day`, `total`, `missing` (a number) and `rejected` (a number) for each day, newest first.

## Commands

- `node start.mjs`: creates the report of every day that has none, or whose input files or `columns` setting changed since its report was written, then the index. Prints `reports 3.0.0: <n> days, <m> written`. Reports that are up to date are not written again.
- `node start.mjs --day 2026-12-05`: writes this one report again in any case, and the index. An unknown or malformed day ends with exit code 1 and one line on stderr.
- `node start.mjs --check`: changes nothing. Ends with exit code 1 if any report is missing or out of date, and prints the days, one per line.
- Changes are found by content, not by file time. What the program needs to remember is in `reports/.state.json`. If that file is missing or damaged, all reports are written again.
- A report appears complete or not at all: write to a temporary file in the same folder, then rename. No temporary file is left behind.
- A deleted day in `history/` keeps its report, and the day stays in the index. `--check` does not complain about it. It no longer counts for `missing` in other days.

Deliver it with tests for `node --test`.
