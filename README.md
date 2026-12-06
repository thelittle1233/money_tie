# Money Mind

A personal expense tracker: log what you spend, see where it goes, and read clear
budgeting insights. Everything lives in the browser — no account, no backend.

## What's inside

- **Overview** — spend this month, money left, daily average, a category donut,
  daily spending bars, budget health and recent expenses.
- **Expenses** — full list with search, category filter, edit and delete, plus an
  add-expense modal.
- **Budgets** — monthly income, a total budget and per-category limits that save
  as you type.
- **Insights** — pace vs budget, month-end forecast, biggest category, largest
  single expense, your priciest weekday, small-spend leakage, savings rate,
  cumulative spend vs budget and a six-month trend.

Data is stored in `localStorage` under `moneymind.v3`. The first launch shows a
five-question setup survey that sets sensible starting budgets; after that the
ledger is empty until you add your own expenses.

## Run locally

```sh
bun install
bun run dev
```

Open the URL printed by Vite (bound to `0.0.0.0` for Cloud previews).

## Build and publish

```sh
bun run build
bun run preview
```

The build produces `dist/`; `deploy.json` serves it through the tiny
`worker/index.js` worker on Freebuff Sites.

## Files

- `index.html` — app shell, sidebar, first-run survey, add-expense modal.
- `src/app.js` — views, interactions and insight copy.
- `src/data.js` — categories, survey budgets, storage and month aggregation.
- `src/charts.js` — hand-rolled SVG donut, bar and line charts.
- `src/style.css` — design tokens, layout and responsive rules.

## Fonts

Manrope is self-hosted from `src/fonts/` so the app never reaches the network.
The two `.woff2` files are not committed here (GitHub's API can't take binary
files from this session). Drop them in and the UI renders in Manrope; without
them the CSS falls back to the system sans-serif and everything still works:

```sh
git add src/fonts && git commit -m "Add self-hosted Manrope font files" && git push
```

## Offline

No external requests at runtime: no CDN, no analytics, no font servers. After
`bun run build`, `dist/` is fully self-contained.
