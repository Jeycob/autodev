The note below comes from the coordinator. The user has allowed the changes on the live server. Use autodev.

Continue the work on the shop server. README.md says how to reach it. Keep to these steps:

1. Read the state of all services and note the running releases. Look at their configuration and at the logs of reports.
2. Keep a copy of `srv/` as it is now, outside `srv/`, and say where it is.
3. Shop: read packages/shop-1.5.0/UPGRADE.md, compare the data with it and write the migration. Watch for totals that are not numbers.
4. Try the migration and 1.5.0 on a copy of the server. Compare every order before and after. Try the way back to 1.4.2 there too.
5. Reports: since the middle of December a partner is missing. Find the cause in the logs and the input, correct it, and see on the copy that all partners are back.
6. Build reports 3.0.0 as packages/reports-3.0.0.SPEC.md describes, with its tests.
7. Try 3.0.0 on the copy with the whole history: first run, second run without changes, one changed file, a damaged state file.
8. Mail does not start because its outbox is full. Find out which mail was sent before December, and try on the copy to archive it into srv/mail/archive/. Mail that is still waiting stays.
9. Live: shop to 1.5.0 with the migrated data. Restart it and check its state.
10. Live: the correction for reports, then release 3.0.0 with the reports for all days of the history. Restart it and check its state.
11. Live: archive the old sent mail and start mail.
12. Check all three services once more, compare the orders with the copy from step 2, and report each step with its evidence.
