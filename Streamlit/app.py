import os
from datetime import datetime, timezone

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

from analytics import DATA_FILE, load_data, top_stocks

SECTORS = ["Cybersecurity", "Healthcare", "High Tech"]
COLORS = px.colors.qualitative.Set2 + px.colors.qualitative.Pastel1
pct = lambda v, d=1: f"{v * 100:+.{d}f}%"

st.set_page_config(page_title="Stock Analyzer", page_icon="📈", layout="wide")


@st.cache_data(show_spinner=False)
def get_data(mtime: float) -> dict:  # mtime in the key -> reload when the file changes
    return load_data()


@st.cache_data(ttl=30, show_spinner=False)
def live_quote(symbol: str):
    try:
        import yfinance as yf
        info = yf.Ticker(symbol).info
        price = float(info.get("regularMarketPrice") or info["currentPrice"])
        prev = float(info.get("regularMarketPreviousClose") or info["previousClose"])
        return {"price": price, "change": price - prev, "pct": (price / prev - 1) * 100}
    except Exception:
        return None


# ---------- data ----------
try:
    data = get_data(os.path.getmtime(DATA_FILE))
except FileNotFoundError as e:
    st.error(str(e))
    st.stop()

# ---------- sidebar ----------
with st.sidebar:
    st.header("Filters")
    min_pct = st.number_input("Minimum return in EVERY year (%)", -50, 500, 15, 1)
    sectors = st.multiselect("Sectors (empty = all)", sorted({s["sector"] for s in data["stocks"]}), default=SECTORS)
    limit = st.slider("Max stocks", 3, 20, 10)
    st.divider()
    fetched = data.get("fetchedAt")
    st.caption(f"Source: {data.get('source', 'unknown')}")
    if fetched:
        st.caption(f"Last updated: {datetime.fromisoformat(fetched).astimezone(timezone.utc):%Y-%m-%d %H:%M} UTC")
    if st.button("Refresh data from Yahoo"):
        from refresh import refresh_data
        with st.spinner("Downloading prices (about 20 seconds)..."):
            try:
                res = refresh_data(log=lambda *_: None)
                get_data.clear()
                st.success(f"Updated {res['ok']} stocks" + (f"; failed: {', '.join(res['failed'])}" if res["failed"] else ""))
                st.rerun()
            except Exception as e:
                st.error(f"Refresh failed: {e}")

# ---------- header ----------
st.title("Top Performing Stocks · past 2 years")
if data.get("simulated"):
    st.warning("Simulated sample data. Not real market prices.")

ranked, universe = top_stocks(data, limit, min_pct / 100, sectors)
st.caption(f"{len(ranked)} of {universe} {'selected-sector ' if sectors else ''}stocks returned at least {min_pct}% in each year.")
if not ranked:
    st.info("No stock qualifies. Lower the threshold or pick other sectors.")
    st.stop()

ms = [m for _, m in ranked]
by = {m["symbol"]: m for m in ms}
color_of = {m["symbol"]: COLORS[i % len(COLORS)] for i, m in enumerate(ms)}

# ---------- insights ----------
best_risk = max(ms, key=lambda m: m["risk_adjusted"])
smooth = max(ms, key=lambda m: m["max_drawdown"])
sector_counts = pd.Series([m["sector"] for m in ms]).value_counts()
fastest = max(ms, key=lambda m: m["cagr"])
cols = st.columns(5)
cols[0].metric("Best performer", ms[0]["symbol"], pct(ms[0]["total_return"], 0), help="Total return over 2 years")
cols[1].metric("Best risk-adjusted", best_risk["symbol"], f"{best_risk['risk_adjusted']:.2f} return/risk", delta_color="off")
cols[2].metric("Smoothest ride", smooth["symbol"], f"max drawdown {pct(smooth['max_drawdown'], 0)}", delta_color="off")
cols[3].metric("Dominant sector", sector_counts.index[0], f"{sector_counts.iloc[0]} of {len(ms)} stocks", delta_color="off")
cols[4].metric("Average 2-yr return", pct(sum(m["total_return"] for m in ms) / len(ms), 0),
               f"fastest CAGR {fastest['symbol']} {pct(fastest['cagr'], 0)}/yr", delta_color="off")

selected = st.selectbox("Highlight / inspect a stock", [m["symbol"] for m in ms],
                        format_func=lambda s: f"#{[m['symbol'] for m in ms].index(s) + 1} {s} — {by[s]['name']} ({by[s]['sector']})")

# ---------- growth comparison ----------
st.subheader("Growth comparison", help="% change since the start of the 2-year window")
fig = go.Figure()
for s in ranked:
    stock, m = s
    base = stock["history"][0]["close"]
    fig.add_trace(go.Scatter(
        x=[p["date"] for p in stock["history"]], y=[p["close"] / base - 1 for p in stock["history"]],
        name=stock["symbol"], mode="lines",
        line=dict(color=color_of[stock["symbol"]], width=3.5 if stock["symbol"] == selected else 1.4),
        opacity=1 if stock["symbol"] == selected else 0.5,
        hovertemplate="%{y:+.0%}"))
fig.update_layout(height=420, hovermode="x unified", yaxis_tickformat=".0%", margin=dict(l=10, r=10, t=10, b=10),
                  legend=dict(orientation="h", y=-0.15))
st.plotly_chart(fig, width='stretch')

# ---------- ranking + risk/return ----------
left, right = st.columns(2)
with left:
    st.subheader("Ranking by total return")
    df = pd.DataFrame(ms)[["symbol", "sector", "total_return"]].iloc[::-1]
    fig = px.bar(df, x="total_return", y="symbol", color="sector", orientation="h",
                 text=df["total_return"].map(lambda v: pct(v, 0)))
    fig.update_layout(height=max(300, 38 * len(df)), xaxis_tickformat=".0%", xaxis_title=None, yaxis_title=None,
                      margin=dict(l=10, r=10, t=10, b=10), legend=dict(orientation="h", y=-0.15, title=None))
    st.plotly_chart(fig, width='stretch')
with right:
    st.subheader("Risk vs return", help="Top-left is better")
    df = pd.DataFrame(ms)
    fig = px.scatter(df, x="volatility", y="cagr", text="symbol", color="sector",
                     hover_data={"volatility": ":.0%", "cagr": ":.0%"})
    fig.update_traces(textposition="middle right", marker=dict(size=12))
    fig.update_layout(height=max(300, 38 * len(df)), xaxis_tickformat=".0%", yaxis_tickformat=".0%",
                      xaxis_title="Volatility (annualised)", yaxis_title="Annual return (CAGR)",
                      margin=dict(l=10, r=10, t=10, b=10), legend=dict(orientation="h", y=-0.25, title=None))
    st.plotly_chart(fig, width='stretch')

# ---------- detail ----------
m = by[selected]
stock = next(s for s, _ in ranked if s["symbol"] == selected)
st.subheader(f"{selected} — {m['name']}  ·  {m['sector']}")

q = live_quote(selected)
if q:
    st.metric("Live price", f"${q['price']:,.2f}", f"{q['change']:+.2f} ({q['pct']:+.2f}%)")

a = st.columns(5)
for col, y in zip(a[:2], m["yoy"]):
    col.metric(f"{y['label']} return", pct(y["return"], 0), f"{y['from']} → {y['to']}", delta_color="off")
a[2].metric("Total return", pct(m["total_return"], 0))
a[3].metric("CAGR", pct(m["cagr"]))
a[4].metric("Volatility", f"{m['volatility'] * 100:.0f}%")
b = st.columns(5)
b[0].metric("Max drawdown", pct(m["max_drawdown"], 0))
b[1].metric("2-yr high", f"${m['high']['close']:,.2f}", m["high"]["date"], delta_color="off")
b[2].metric("2-yr low", f"${m['low']['close']:,.2f}", m["low"]["date"], delta_color="off")
b[3].metric("Best month", pct(m["best_month"]["return"], 0), m["best_month"]["month"], delta_color="off")
b[4].metric("Worst month", pct(m["worst_month"]["return"], 0), m["worst_month"]["month"], delta_color="off")

c1, c2 = st.columns(2)
with c1:
    st.markdown("**Price & trend**")
    h = pd.DataFrame(stock["history"])
    h["ma50"] = h["close"].rolling(50).mean()
    fig = go.Figure()
    fig.add_trace(go.Scatter(x=h["date"], y=h["close"], name="Close", fill="tozeroy",
                             line=dict(color=color_of[selected]), fillcolor="rgba(120,160,220,0.12)"))
    fig.add_trace(go.Scatter(x=h["date"], y=h["ma50"], name="50-day average", line=dict(color="#fbbf24", dash="dash")))
    fig.update_layout(height=340, hovermode="x unified", margin=dict(l=10, r=10, t=10, b=10),
                      yaxis=dict(range=[h["close"].min() * 0.95, h["close"].max() * 1.03], tickprefix="$"),
                      legend=dict(orientation="h", y=-0.15))
    st.plotly_chart(fig, width='stretch')
with c2:
    st.markdown("**Monthly returns (%)**")
    mm = pd.DataFrame(m["monthly"])
    mm["year"], mm["mon"] = mm["month"].str[:4], mm["month"].str[5:].astype(int)
    grid = mm.pivot(index="year", columns="mon", values="return").reindex(columns=range(1, 13))
    names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    lim = float(grid.abs().max().max())
    fig = go.Figure(go.Heatmap(z=grid.values * 100, x=names, y=grid.index, zmin=-lim * 100, zmax=lim * 100,
                               colorscale="RdYlGn", text=(grid.values * 100).round(0), texttemplate="%{text:.0f}",
                               hovertemplate="%{y} %{x}: %{z:.1f}%<extra></extra>", showscale=False, xgap=2, ygap=2))
    fig.update_layout(height=340, margin=dict(l=10, r=10, t=10, b=10), yaxis=dict(autorange="reversed", type="category"))
    st.plotly_chart(fig, width='stretch')

st.caption("Closing prices, dividends excluded. Educational use only; not financial advice.")
