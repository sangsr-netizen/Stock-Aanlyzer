const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// In-memory data store (replace with a database later)
let stocks = [
  { id: 1, symbol: 'AAPL', name: 'Apple Inc.', price: 190.5, sector: 'Technology' },
  { id: 2, symbol: 'GOOGL', name: 'Alphabet Inc.', price: 140.2, sector: 'Technology' },
  { id: 3, symbol: 'TSLA', name: 'Tesla Inc.', price: 245.8, sector: 'Automotive' },
];
let nextId = 4;

let watchlist = [];

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// ---- Live quotes ----
const { getQuotes } = require('./quotes');
// GET /api/quotes?symbols=AAPL,MSFT  (max 50)
app.get('/api/quotes', async (req, res, next) => {
  try {
    const symbols = String(req.query.symbols || '')
      .split(',').map((s) => s.trim().toUpperCase()).filter((s) => /^[A-Z0-9.\-^]{1,12}$/.test(s)).slice(0, 50);
    if (!symbols.length) return res.status(400).json({ error: 'symbols query param required, e.g. ?symbols=AAPL,MSFT' });
    res.json({ quotes: await getQuotes(symbols) });
  } catch (e) { next(e); }
});

// ---- Top performers (2-year analysis) ----
const { topStocks } = require('./analytics');

// ?minReturn=0.15 (fraction, default 0.15) -> every YoY period must be >= this. ?limit=10
const parseCriteria = (q) => {
  const mr = q.minReturn === undefined ? 0.15 : parseFloat(q.minReturn);
  return {
    limit: Math.min(parseInt(q.limit, 10) || 10, 50),
    minReturn: Number.isFinite(mr) ? mr : 0.15,
    // ?sectors=Cybersecurity,Healthcare  (case-insensitive; empty = all sectors)
    sectors: String(q.sectors || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean),
  };
};

// Ranked summary of qualifying top performers (no price history)
app.get('/api/top-stocks', (req, res, next) => {
  try {
    const { limit, minReturn, sectors } = parseCriteria(req.query);
    const { simulated, ranked, universeSize } = topStocks(limit, minReturn, sectors);
    res.json({
      simulated,
      criteria: { minReturn, rule: 'every year-over-year period >= minReturn', universeSize },
      stocks: ranked.map(({ m }, i) => ({ rank: i + 1, ...m })),
    });
  } catch (e) { next(e); }
});

// Price history for all qualifying stocks (used by the comparison chart)
app.get('/api/top-stocks/history', (req, res, next) => {
  try {
    const { limit, minReturn, sectors } = parseCriteria(req.query);
    const { simulated, ranked } = topStocks(limit, minReturn, sectors);
    res.json({
      simulated,
      series: ranked.map(({ stock }) => ({
        symbol: stock.symbol,
        name: stock.name,
        history: stock.history.map(({ date, close }) => ({ date, close })),
      })),
    });
  } catch (e) { next(e); }
});

// Full detail (metrics + history incl. volume) for one stock, regardless of criteria
app.get('/api/top-stocks/:symbol', (req, res, next) => {
  try {
    const { ranked } = topStocks(500, -Infinity);
    const idx = ranked.findIndex(({ stock }) => stock.symbol === req.params.symbol.toUpperCase());
    if (idx === -1) return res.status(404).json({ error: 'Stock not found' });
    const { stock, m } = ranked[idx];
    res.json({ ...m, history: stock.history });
  } catch (e) { next(e); }
});

// ---- Stocks CRUD ----
app.get('/api/stocks', (req, res) => {
  const { sector, q } = req.query;
  let result = stocks;
  if (sector) result = result.filter((s) => s.sector.toLowerCase() === sector.toLowerCase());
  if (q) {
    const term = q.toLowerCase();
    result = result.filter(
      (s) => s.symbol.toLowerCase().includes(term) || s.name.toLowerCase().includes(term)
    );
  }
  res.json(result);
});

app.get('/api/stocks/:symbol', (req, res) => {
  const stock = stocks.find((s) => s.symbol === req.params.symbol.toUpperCase());
  if (!stock) return res.status(404).json({ error: 'Stock not found' });
  res.json(stock);
});

app.post('/api/stocks', (req, res) => {
  const { symbol, name, price, sector } = req.body;
  if (!symbol || !name || typeof price !== 'number') {
    return res.status(400).json({ error: 'symbol, name and numeric price are required' });
  }
  const upper = symbol.toUpperCase();
  if (stocks.some((s) => s.symbol === upper)) {
    return res.status(409).json({ error: 'Stock already exists' });
  }
  const stock = { id: nextId++, symbol: upper, name, price, sector: sector || 'Unknown' };
  stocks.push(stock);
  res.status(201).json(stock);
});

app.put('/api/stocks/:symbol', (req, res) => {
  const stock = stocks.find((s) => s.symbol === req.params.symbol.toUpperCase());
  if (!stock) return res.status(404).json({ error: 'Stock not found' });
  const { name, price, sector } = req.body;
  if (name !== undefined) stock.name = name;
  if (price !== undefined) {
    if (typeof price !== 'number') return res.status(400).json({ error: 'price must be a number' });
    stock.price = price;
  }
  if (sector !== undefined) stock.sector = sector;
  res.json(stock);
});

app.delete('/api/stocks/:symbol', (req, res) => {
  const upper = req.params.symbol.toUpperCase();
  const before = stocks.length;
  stocks = stocks.filter((s) => s.symbol !== upper);
  if (stocks.length === before) return res.status(404).json({ error: 'Stock not found' });
  watchlist = watchlist.filter((w) => w !== upper);
  res.status(204).end();
});

// ---- Watchlist ----
app.get('/api/watchlist', (req, res) => {
  res.json(stocks.filter((s) => watchlist.includes(s.symbol)));
});

app.post('/api/watchlist', (req, res) => {
  const symbol = (req.body.symbol || '').toUpperCase();
  if (!stocks.some((s) => s.symbol === symbol)) {
    return res.status(404).json({ error: 'Stock not found' });
  }
  if (!watchlist.includes(symbol)) watchlist.push(symbol);
  res.status(201).json({ watchlist });
});

app.delete('/api/watchlist/:symbol', (req, res) => {
  const upper = req.params.symbol.toUpperCase();
  watchlist = watchlist.filter((w) => w !== upper);
  res.json({ watchlist });
});

// 404 + error handlers
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// ---- Automatic daily data refresh ----
const fs = require('fs');
const { refreshData, OUT } = require('./scripts/fetchYahoo');
const DAY_MS = 24 * 60 * 60 * 1000;
const refresh = () => refreshData().catch((e) => console.error('Data refresh failed:', e.message));
const dataAge = () => (fs.existsSync(OUT) ? Date.now() - fs.statSync(OUT).mtimeMs : Infinity);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  if (process.env.AUTO_REFRESH !== 'false') {
    if (dataAge() > DAY_MS) { console.log('Price data older than 24h, refreshing in background...'); refresh(); }
    setInterval(() => { if (dataAge() > DAY_MS) refresh(); }, 60 * 60 * 1000); // check hourly
  }
});
