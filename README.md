# Stock Analyzer

A Streamlit dashboard that ranks the best-performing stocks of the past two years and shows insights about them. It uses real market data from Yahoo Finance and focuses on three sectors: **Cybersecurity**, **Healthcare** and **High Tech**.

A stock qualifies only if it returned at least **15% in each year**. The threshold and sectors can be changed in the sidebar.

## What it does

- Ranks qualifying stocks by 2-year return, with a sector filter.
- Compares growth, risk and return across stocks using interactive charts.
- Shows a detail view per stock: price trend with a 50-day average, monthly returns, drawdown, volatility, Year 1 and Year 2 returns.
- Shows a live price for the selected stock.
- Refreshes market data from Yahoo Finance with one click.

## Tech stack

- **App and UI:** Python, Streamlit
- **Charts:** Plotly
- **Data handling:** pandas
- **Market data:** Yahoo Finance via `yfinance` (no API key), stored in `Data/stocks.json`

## How it fits together

```
Yahoo Finance ──> refresh.py ──> Data/stocks.json ──> analytics.py ──> app.py (Streamlit)
                  downloads       price history        metrics+filters   charts and filters
```

```
Stock Ananlzer/
├── Streamlit/
│   ├── app.py            Dashboard UI
│   ├── analytics.py      Returns, volatility, drawdown, filtering
│   ├── refresh.py        Downloads prices from Yahoo Finance
│   └── requirements.txt  Python dependencies
└── Data/
    └── stocks.json       Price history (stock list, sectors and daily closes)
```

## Run locally

Requires Python 3.10 or newer (tested on 3.11) and an internet connection.

```bash
cd Streamlit
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
streamlit run app.py
```

Open http://localhost:8501.

## Run on a server

```bash
streamlit run app.py --server.port 8501 --server.address 0.0.0.0
```

- Open port 8501 in the firewall, or put a reverse proxy such as nginx in front.
- Keep it running with `tmux`, `systemd` or Docker.
- There is no login. Restrict access if the server is public.
- Streamlit Community Cloud also works: point it at `Streamlit/app.py`. The `Data/stocks.json` file must be in the repo.

## Updating data

- Click **Refresh data from Yahoo** in the sidebar, or run `python refresh.py` from the `Streamlit/` folder.
- To track different stocks, add or remove entries (`symbol`, `name`, `sector`) in `Data/stocks.json`, then refresh. To add a new sector, select it in the sidebar's sector list.
- Set `STOCKS_DATA=/path/to/stocks.json` to use a different data file.

## Limitations

- Yahoo Finance is an unofficial source and may change or break without notice.
- Returns use closing prices and exclude dividends.
- Only stocks listed in `Data/stocks.json` are ranked.
- Not financial advice...
