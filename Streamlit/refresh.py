"""Download ~2 years of daily prices from Yahoo Finance (yfinance) into Data/stocks.json.
Uses the symbols/names/sectors already in the data file, so the stock list stays in one place.
CLI: python refresh.py"""
import json
import time
from datetime import date, datetime, timezone, timedelta

import yfinance as yf

from analytics import DATA_FILE, load_data


def refresh_data(log=print) -> dict:
    universe = [{k: s[k] for k in ("symbol", "name", "sector")} for s in load_data()["stocks"]]
    end = date.today() + timedelta(days=1)
    start = date.today().replace(year=date.today().year - 2)

    stocks, failed = [], []
    for u in universe:
        try:
            df = yf.Ticker(u["symbol"]).history(start=start.isoformat(), end=end.isoformat(),
                                                interval="1d", auto_adjust=False)
            df = df.dropna(subset=["Close"])
            if len(df) < 200:
                raise ValueError(f"only {len(df)} data points")
            history = [{"date": idx.strftime("%Y-%m-%d"), "close": round(float(r.Close), 2), "volume": int(r.Volume)}
                       for idx, r in df.iterrows()]
            stocks.append({**u, "history": history})
            log(f"ok   {u['symbol']:5} {len(history)} days")
        except Exception as e:  # keep going; report at the end
            failed.append(u["symbol"])
            log(f"FAIL {u['symbol']}: {e}")
        time.sleep(0.3)

    if not stocks:
        raise RuntimeError("No data fetched; existing data left untouched.")
    payload = {"simulated": False, "source": "Yahoo Finance (yfinance)",
               "fetchedAt": datetime.now(timezone.utc).isoformat(), "stocks": stocks}
    tmp = DATA_FILE.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(payload))
    tmp.replace(DATA_FILE)  # atomic swap
    return {"ok": len(stocks), "failed": failed}


if __name__ == "__main__":
    print(refresh_data())
