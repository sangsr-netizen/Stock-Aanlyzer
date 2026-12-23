import { useEffect, useMemo, useState } from 'react'
import ComparisonChart from './components/ComparisonChart'
import RankingBars from './components/RankingBars'
import RiskReturn from './components/RiskReturn'
import DetailChart from './components/DetailChart'
import MonthlyHeatmap from './components/MonthlyHeatmap'
import { COLORS, pct } from './useChart'

const SECTORS = ['Cybersecurity', 'Healthcare', 'High Tech']

const j = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} → ${r.status}`); return r.json() })

function buildInsights(stocks) {
  const byCagr = [...stocks].sort((a, b) => b.cagr - a.cagr)
  const bySharpe = [...stocks].sort((a, b) => b.sharpeLike - a.sharpeLike)
  const byDD = [...stocks].sort((a, b) => b.maxDrawdown - a.maxDrawdown)
  const sectors = {}
  stocks.forEach((s) => { sectors[s.sector] = (sectors[s.sector] || 0) + 1 })
  const topSector = Object.entries(sectors).sort((a, b) => b[1] - a[1])[0]
  const avg = stocks.reduce((a, s) => a + s.totalReturn, 0) / stocks.length
  return [
    { label: 'Best performer', value: stocks[0].symbol, note: `${pct(stocks[0].totalReturn, 0)} over 2 years` },
    { label: 'Best risk-adjusted', value: bySharpe[0].symbol, note: `${bySharpe[0].sharpeLike.toFixed(2)} return per unit of risk` },
    { label: 'Smoothest ride', value: byDD[0].symbol, note: `max drawdown only ${pct(byDD[0].maxDrawdown, 0)}` },
    { label: 'Dominant sector', value: topSector[0], note: `${topSector[1]} of ${stocks.length} stocks` },
    { label: 'Average 2-yr return', value: pct(avg, 0), note: `fastest CAGR: ${byCagr[0].symbol} ${pct(byCagr[0].cagr, 0)}/yr` },
  ]
}

export default function App() {
  const [stocks, setStocks] = useState(null)
  const [series, setSeries] = useState(null)
  const [simulated, setSimulated] = useState(false)
  const [selected, setSelected] = useState(null)
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState(null)
  const [minPct, setMinPct] = useState(15) // minimum return required in EVERY year, in %
  const [universe, setUniverse] = useState(0)
  const [sectors, setSectors] = useState(SECTORS) // default: the three focus sectors; empty = every sector
  const toggleSector = (x) => setSectors((cur) => (cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x]))

  useEffect(() => {
    const q = `minReturn=${(Number(minPct) || 0) / 100}&sectors=${encodeURIComponent(sectors.join(','))}`
    Promise.all([j(`/api/top-stocks?${q}`), j(`/api/top-stocks/history?${q}`)])
      .then(([t, h]) => {
        setStocks(t.stocks); setSeries(h.series); setSimulated(t.simulated); setUniverse(t.criteria.universeSize)
        setSelected((cur) => (t.stocks.some((s) => s.symbol === cur) ? cur : t.stocks[0]?.symbol ?? null))
        setError(null)
      })
      .catch((e) => setError(e.message))
  }, [minPct, sectors])

  useEffect(() => {
    if (selected) j(`/api/top-stocks/${selected}`).then(setDetail).catch((e) => setError(e.message))
    else setDetail(null)
  }, [selected])

  const [quote, setQuote] = useState(null)
  useEffect(() => {
    if (!selected) return
    setQuote(null)
    let alive = true
    const load = () => j(`/api/quotes?symbols=${selected}`).then((r) => alive && setQuote(r.quotes[0] || null)).catch(() => alive && setQuote(null))
    load()
    const t = setInterval(load, 30000) // refresh every 30s
    return () => { alive = false; clearInterval(t) }
  }, [selected])

  const insights = useMemo(() => (stocks?.length ? buildInsights(stocks) : []), [stocks])
  const color = stocks ? COLORS[stocks.findIndex((s) => s.symbol === selected)] : '#4e79a7'

  if (error) return <div className="page"><p className="error">Could not load data: {error}. Is the backend running on port 5000?</p></div>
  if (!stocks || !series) return <div className="page"><p>Loading…</p></div>

  return (
    <div className="page">
      <header>
        <h1>Top Performing Stocks <span>· past 2 years · all sectors</span></h1>
        <div className="criteria">
          <label>
            Minimum return every year (YoY) ≥{' '}
            <input type="number" min="-50" max="500" step="1" value={minPct}
              onChange={(e) => setMinPct(e.target.value)} /> %
          </label>
          <div className="chips">
            <button className={sectors.length === 0 ? 'chip on' : 'chip'} onClick={() => setSectors([])}>All sectors</button>
            <button className="chip" onClick={() => setSectors(SECTORS)} title="Cybersecurity + Healthcare + High Tech">Reset</button>
            {SECTORS.map((x) => (
              <button key={x} className={sectors.includes(x) ? 'chip on' : 'chip'} onClick={() => toggleSector(x)}>{x}</button>
            ))}
          </div>
          <span className="count">{stocks.length} of {universe} {sectors.length ? 'selected-sector ' : ''}stocks qualify{stocks.length === 10 ? ' (showing top 10)' : ''}</span>
        </div>
        {simulated && <div className="banner">Simulated sample data — not real market prices. Do not use for investment decisions.</div>}
      </header>

      {stocks.length === 0 && <p className="error">No {sectors.length ? sectors.join(' / ') : ''} stock returned at least {minPct}% in each year. Try a lower threshold or another sector.</p>}

      {stocks.length > 0 && <>
      <section className="insights">
        {insights.map((i) => (
          <div className="card" key={i.label}>
            <div className="label">{i.label}</div>
            <div className="value">{i.value}</div>
            <div className="note">{i.note}</div>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2>Growth comparison <small>% change since start · click a line to select · hover for values</small></h2>
        <ComparisonChart series={series} selected={selected} onSelect={setSelected} />
      </section>

      <div className="grid2">
        <section className="panel">
          <h2>Ranking by total return</h2>
          <RankingBars stocks={stocks} selected={selected} onSelect={setSelected} />
        </section>
        <section className="panel">
          <h2>Risk vs return <small>top-left is better</small></h2>
          <RiskReturn stocks={stocks} selected={selected} onSelect={setSelected} />
        </section>
      </div>

      {detail && (
        <section className="panel">
          <h2>
            <select value={selected} onChange={(e) => setSelected(e.target.value)}>
              {stocks.map((s) => <option key={s.symbol} value={s.symbol}>#{s.rank} {s.symbol} — {s.name} ({s.sector})</option>)}
            </select>
            <small>{detail.sector}</small>
            {quote && (
              <span className="live">
                <b>${quote.price?.toFixed(2)}</b>{' '}
                <span style={{ color: quote.change >= 0 ? '#4ade80' : '#f87171' }}>
                  {quote.change >= 0 ? '▲' : '▼'} {Math.abs(quote.change).toFixed(2)} ({quote.changePercent >= 0 ? '+' : ''}{quote.changePercent.toFixed(2)}%)
                </span>
                <em>{quote.marketState === 'REGULAR' ? '● live' : `market ${quote.marketState.toLowerCase()}`}</em>
              </span>
            )}
          </h2>
          <div className="stats">
            {detail.yoy.map((y) => (
              <Stat key={y.label} l={`${y.label} return`} v={pct(y.return, 0)} n={`${y.from} → ${y.to}`} ok={y.return >= minPct / 100} />
            ))}
            <Stat l="Total return" v={pct(detail.totalReturn, 0)} />
            <Stat l="CAGR" v={pct(detail.cagr, 1)} />
            <Stat l="Volatility" v={`${(detail.volatility * 100).toFixed(0)}%`} />
            <Stat l="Max drawdown" v={pct(detail.maxDrawdown, 0)} />
            <Stat l="2-yr high" v={`$${detail.high.close}`} n={detail.high.date} />
            <Stat l="2-yr low" v={`$${detail.low.close}`} n={detail.low.date} />
            <Stat l="Best month" v={pct(detail.bestMonth.return, 0)} n={detail.bestMonth.month} />
            <Stat l="Worst month" v={pct(detail.worstMonth.return, 0)} n={detail.worstMonth.month} />
            <Stat l="Up months" v={`${(detail.positiveMonthsPct * 100).toFixed(0)}%`} />
          </div>
          <div className="grid2">
            <div><h3>Price &amp; trend</h3><DetailChart history={detail.history} color={color} /></div>
            <div><h3>Monthly returns (%)</h3><MonthlyHeatmap monthly={detail.monthly} /></div>
          </div>
        </section>
      )}
      </>}
    </div>
  )
}

function Stat({ l, v, n, ok }) {
  return (
    <div className="stat">
      <div className="label">{l}</div>
      <div className="value" style={ok === undefined ? undefined : { color: ok ? '#4ade80' : '#f87171' }}>{v}</div>
      {n && <div className="note">{n}</div>}
    </div>
  )
}
