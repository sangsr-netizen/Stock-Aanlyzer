"""Metrics and filtering: returns, volatility, drawdown, year-over-year qualification."""
import json
import math
import os
from datetime import date, timedelta
from pathlib import Path

DATA_FILE = Path(os.environ.get("STOCKS_DATA", Path(__file__).resolve().parent.parent / "Data" / "stocks.json"))


def load_data(path: Path = DATA_FILE) -> dict:
    if not path.exists():
        raise FileNotFoundError(f"{path} not found. Use the 'Refresh data' button or run the Node fetch script.")
    return json.loads(path.read_text())


def metrics(stock: dict) -> dict:
    h = stock["history"]
    first, last = h[0]["close"], h[-1]["close"]

    rets = [math.log(h[i]["close"] / h[i - 1]["close"]) for i in range(1, len(h))]
    mean = sum(rets) / len(rets)
    var = sum((r - mean) ** 2 for r in rets) / (len(rets) - 1)
    volatility = math.sqrt(var * 252)

    peak, max_dd = h[0]["close"], 0.0
    high = low = h[0]
    for p in h:
        peak = max(peak, p["close"])
        max_dd = min(max_dd, p["close"] / peak - 1)
        if p["close"] > high["close"]:
            high = p
        if p["close"] < low["close"]:
            low = p

    month_end: dict[str, float] = {}
    for p in h:
        month_end[p["date"][:7]] = p["close"]
    months = list(month_end.items())
    monthly = [
        {"month": m, "return": (c / first - 1) if i == 0 else (c / months[i - 1][1] - 1)}
        for i, (m, c) in enumerate(months)
    ]
    best = max(monthly, key=lambda x: x["return"])
    worst = min(monthly, key=lambda x: x["return"])

    # Year-over-year: split at the first close on/after one year before the last date
    last_date = date.fromisoformat(h[-1]["date"])
    try:
        cutoff = last_date.replace(year=last_date.year - 1)
    except ValueError:  # Feb 29
        cutoff = last_date - timedelta(days=365)
    mid = next((i for i, p in enumerate(h) if p["date"] >= cutoff.isoformat()), 0)
    if mid < 1:
        mid = len(h) // 2
    yoy = [
        {"label": "Year 1", "from": h[0]["date"], "to": h[mid]["date"], "return": h[mid]["close"] / first - 1},
        {"label": "Year 2", "from": h[mid]["date"], "to": h[-1]["date"], "return": last / h[mid]["close"] - 1},
    ]

    years = (len(h) - 1) / 252
    cagr = (last / first) ** (1 / years) - 1
    return {
        "symbol": stock["symbol"], "name": stock["name"], "sector": stock["sector"],
        "start_price": first, "end_price": last,
        "total_return": last / first - 1,
        "yoy": yoy, "min_yoy": min(y["return"] for y in yoy),
        "cagr": cagr, "volatility": volatility,
        "risk_adjusted": cagr / volatility if volatility else 0.0,
        "max_drawdown": max_dd,
        "high": {"date": high["date"], "close": high["close"]},
        "low": {"date": low["date"], "close": low["close"]},
        "best_month": best, "worst_month": worst,
        "positive_months_pct": sum(m["return"] > 0 for m in monthly) / len(monthly),
        "monthly": monthly,
    }


def top_stocks(data: dict, limit: int = 10, min_return: float = 0.15, sectors: list[str] | None = None):
    """A stock qualifies only if EVERY year-over-year period returned >= min_return.
    Returns (ranked, universe_size). Empty `sectors` = all sectors."""
    wanted = {s.lower() for s in (sectors or [])}
    pool = [s for s in data["stocks"] if not wanted or s["sector"].lower() in wanted]
    all_m = [(s, metrics(s)) for s in pool]
    ranked = sorted((x for x in all_m if x[1]["min_yoy"] >= min_return), key=lambda x: -x[1]["total_return"])
    return ranked[:limit], len(all_m)
