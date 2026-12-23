const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '..', 'Data', 'stocks.json');

function load() {
  if (!fs.existsSync(DATA_FILE)) {
    throw new Error('Data/stocks.json missing. Run: npm run generate-data (in Backend)');
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function metrics(stock) {
  const h = stock.history;
  const first = h[0].close;
  const last = h[h.length - 1].close;

  const returns = [];
  for (let i = 1; i < h.length; i++) returns.push(Math.log(h[i].close / h[i - 1].close));
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((a, b) => a + (b - mean) ** 2, 0) / (returns.length - 1);
  const volatility = Math.sqrt(variance * 252);

  let peak = h[0].close, maxDrawdown = 0;
  let high = h[0], low = h[0];
  for (const p of h) {
    if (p.close > peak) peak = p.close;
    maxDrawdown = Math.min(maxDrawdown, p.close / peak - 1);
    if (p.close > high.close) high = p;
    if (p.close < low.close) low = p;
  }

  // Monthly returns (last close of month vs last close of previous month)
  const monthEnds = new Map();
  for (const p of h) monthEnds.set(p.date.slice(0, 7), p.close);
  const months = [...monthEnds.entries()];
  const monthly = months.map(([month, close], i) => ({
    month,
    return: i === 0 ? close / first - 1 : close / months[i - 1][1] - 1,
  }));
  const bestMonth = monthly.reduce((a, b) => (b.return > a.return ? b : a));
  const worstMonth = monthly.reduce((a, b) => (b.return < a.return ? b : a));

  const totalReturn = last / first - 1;

  // Year-over-year: split at the close one year before the last date
  const lastDate = new Date(h[h.length - 1].date);
  lastDate.setUTCFullYear(lastDate.getUTCFullYear() - 1);
  const cutoff = lastDate.toISOString().slice(0, 10);
  let mid = h.findIndex((p) => p.date >= cutoff);
  if (mid < 1) mid = Math.floor(h.length / 2);
  const yoy = [
    { label: 'Year 1', from: h[0].date, to: h[mid].date, return: h[mid].close / first - 1 },
    { label: 'Year 2', from: h[mid].date, to: h[h.length - 1].date, return: last / h[mid].close - 1 },
  ];
  const years = (h.length - 1) / 252;
  const cagr = Math.pow(last / first, 1 / years) - 1;

  return {
    symbol: stock.symbol,
    name: stock.name,
    sector: stock.sector,
    startPrice: first,
    endPrice: last,
    totalReturn,
    yoy,
    minYoy: Math.min(...yoy.map((y) => y.return)),
    cagr,
    volatility,
    sharpeLike: volatility ? cagr / volatility : 0, // return per unit of risk (rf ignored)
    maxDrawdown,
    high: { date: high.date, close: high.close },
    low: { date: low.date, close: low.close },
    bestMonth,
    worstMonth,
    positiveMonthsPct: monthly.filter((m) => m.return > 0).length / monthly.length,
    monthly,
  };
}

// minReturn: a stock qualifies only if EVERY year-over-year period returned >= minReturn.
// Any sector qualifies. Pass -Infinity to disable the filter.
function topStocks(limit = 10, minReturn = 0.15, sectors = []) {
  const data = load();
  const all = data.stocks
    .filter((s) => !sectors.length || sectors.includes(s.sector.toLowerCase()))
    .map((s) => ({ stock: s, m: metrics(s) }));
  const ranked = all
    .filter(({ m }) => m.minYoy >= minReturn)
    .sort((a, b) => b.m.totalReturn - a.m.totalReturn)
    .slice(0, limit);
  return { simulated: !!data.simulated, ranked, universeSize: all.length };
}

module.exports = { load, metrics, topStocks };
