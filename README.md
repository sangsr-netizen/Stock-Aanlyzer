# Stock Analyzer

A dashboard that ranks the best-performing stocks of the past two years and shows insights about them. It uses real market data from Yahoo Finance and focuses on three sectors: **Cybersecurity**, **Healthcare** and **High Tech**.

A stock qualifies only if it returned at least **15% in each year**. The threshold and sectors can be changed in the UI.

## What it does

- Ranks qualifying stocks by 2-year return, with a sector filter.
- Compares growth, risk and return across stocks using interactive charts.
- Shows a detail view per stock: price trend, monthly returns, drawdown, volatility.
- Shows a live price for the selected stock.
- Refreshes market data automatically once a day.

## Tech stack

- **Frontend:** React, D3.js, Vite
- **Backend:** Node.js, Express
- **Data:** Yahoo Finance via `yahoo-finance2` (no API key), stored in a JSON file

## How it fits together

```
Yahoo Finance ──> Backend (Express, :5000) ──> Frontend (React + D3, :5173)
                  fetches, caches, analyses     charts and filters
```

- `Backend/` downloads prices, computes the metrics and serves a JSON API.
- `Frontend/` calls the API and draws the dashboard.
- `Data/` holds the downloaded price history.

## Run locally

Requires Node.js 20 or newer and an internet connection.

```bash
# Install
cd Backend && npm install
cd ../Frontend && npm install

# Terminal 1: backend  (http://localhost:5000)
cd Backend && npm run dev

# Terminal 2: frontend (http://localhost:5173)
cd Frontend && npm run dev
```

Open http://localhost:5173.

To pull fresh prices manually: `cd Backend && npm run fetch-data`.

## Customising

- **Tracked stocks and sectors:** edit `Backend/universe.js`, then run `npm run fetch-data`.
- **Default return threshold:** set in `Backend/Server.js` and `Frontend/src/App.jsx`.

## Limitations

- Yahoo Finance is an unofficial source and may change or break without notice.
- Returns use closing prices and exclude dividends.
- Only stocks listed in `universe.js` are ranked.
- Not financial advice.
