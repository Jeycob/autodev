# Trip splitter

A small web app for friends who share costs on a trip. It must open from `index.html` directly from disk (`file://`), with no build step, no dependencies and no network.

1. **People.** Add and remove people. Trim names. Refuse empty names and duplicates, ignoring case. A person who appears in an expense cannot be removed; say why.
2. **Expenses.** Description, amount, payer, participants (everyone selected by default). Accept `12.50` and `12,50`. Refuse zero, negative or invalid amounts, more than two decimals, and an expense with no participants.
3. **Split.** Equal, or by weights (whole numbers from 1), for example a couple counts as 2.
4. **Rounding.** Work in whole cents. Shares always add up exactly to the amount. Leftover cents go one each to the first participants, in the order people were added.
5. **Balances and settlement.** Show each person's balance and a list of payments that brings everyone to exactly zero, with at most (people - 1) payments.
6. **Edit and delete.** Expenses can be edited. A deleted expense can be restored with Undo.
7. **Storage.** Data survives a reload. Damaged stored data must not break the app.
8. **Export and import.** Export to a JSON file and import it back. An invalid file is refused with a message and changes nothing.
9. **Look.** It should look like a finished product, in light and dark mode by system setting, at 375 px and 1280 px without horizontal scrolling. Empty states say what to do. Everything works from the keyboard. Names that contain HTML are shown as plain text.

## Test hooks

Acceptance tests use these `data-testid` values:

- `person-name`, `person-add`; each person `person-item`, inside it `person-remove`
- `expense-desc`, `expense-amount`, `expense-payer` (a `<select>`), `expense-save`
- in the expense form, one checkbox per person `participant` (its accessible name contains the person's name)
- `split-mode` (a `<select>` with values `equal` and `weights`), and in weights mode one number input per person `weight`, in the order people were added
- each expense `expense-item`, inside it `expense-edit` and `expense-delete`; `undo` appears after a delete
- each balance `balance-item` with attribute `data-cents` (signed integer, positive means the person gets money back), in the order people were added
- each payment `payment-item` with attributes `data-from`, `data-to` (names) and `data-cents`
- visible error text in `error`
- `export`, `import` (a file input, may be visually hidden)
- localStorage key `tripsplit`
