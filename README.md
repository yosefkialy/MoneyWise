# 💸 MoneyWise — Where the money went

A web app for analyzing monthly credit-card statements. You upload the charge-detail
files exported by Israeli credit-card issuers (CAL and Isracard), and the app shows
where the money went — by billing month, in unified categories, with month-to-month
comparisons and savings insights.

> **Note:** This is a tool for **Israeli** credit-card statements, so the UI, the
> category names, and the statement-parsing logic are intentionally in Hebrew — that's
> the language of the source files. Code comments and documentation are in English.

## Running

```bash
npm install   # first time only
npm start     # runs the app at http://localhost:5917
```

Or just double-click `start.command`.

For development (hot reload): `npm run dev` — client on :5918, server on :5917.

## What's inside

- **Navigation by billing month** — each month shows the statements that were billed
  to your account that month (not by the transaction date).
- **Independent categorization** — 13 fixed categories with a rule engine based on the
  merchant name. It does not rely on the issuers' own classification (used only as a
  safety net). Editing a category can create an automatic rule for that merchant.
- **Charge editing** — custom name, category, note, exclusion from totals. Edits are
  preserved even when the same statement is re-imported.
- **Drill-down** — total → categories → merchants → individual charges.
- **Insights** — spikes and drops vs. a 3-month average, new merchants, subscriptions
  and standing orders (incl. annual cost), installment tracking, fees, refunds, and
  foreign transactions.
- **Trends** — a stacked chart by category across all months + a category × month table.

## Supported formats

| Issuer | Identified by | Notes |
|--------|---------------|-------|
| CAL | A card-number marker in the statement header | Includes a "sector" column, billing date in the header |
| Isracard | "transaction details" header + Hebrew month | Sections: on-cycle / off-cycle / immediate |

Both `.csv` and `.xlsx`, under any filename. In older Isracard files with no card
number inside the file, the number is taken from the filename (only when it matches a
`NNNN.csv` or `NNNN_MM_YYYY.csv` pattern).

Re-importing a statement for the same card + month updates the existing statement (no
duplicates) and keeps your edits, matched by each charge's identity.

## Where the data lives

Everything is local: `data/db.json` (+ automatic backups in `data/backups/`, the 20
most recent are kept — created before every import and deletion). These files contain
personal financial data and are **git-ignored** — they are never committed.

## Tech stack

- **Server:** Express + a JSON file store (`server/`, port 5917).
- **Client:** React + Vite + Tailwind, RTL (`client/`).

## Checking the parsers

```bash
STATEMENTS_DIR=/path/to/statements npm run parse:check
# or
npm run parse:check -- /path/to/statements
```
