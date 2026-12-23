// Generates SIMULATED two-year daily price history for 10 stocks.
// Deterministic (seeded) so output is stable. Replace with real market data later.
const fs = require('fs');
const path = require('path');

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gaussian(rand) {
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// annualReturn = target drift, vol = annualised volatility
const universe = [
  { symbol: 'NVDA', name: 'NVIDIA Corp.', sector: 'Technology', start: 130, annualReturn: 0.9, vol: 0.5 },
  { symbol: 'PLTR', name: 'Palantir Technologies', sector: 'Technology', start: 75, annualReturn: 0.85, vol: 0.55 },
  { symbol: 'AVGO', name: 'Broadcom Inc.', sector: 'Technology', start: 230, annualReturn: 0.6, vol: 0.4 },
  { symbol: 'META', name: 'Meta Platforms', sector: 'Communication', start: 600, annualReturn: 0.45, vol: 0.35 },
  { symbol: 'NFLX', name: 'Netflix Inc.', sector: 'Communication', start: 900, annualReturn: 0.42, vol: 0.33 },
  { symbol: 'LLY', name: 'Eli Lilly & Co.', sector: 'Healthcare', start: 800, annualReturn: 0.38, vol: 0.3 },
  { symbol: 'JPM', name: 'JPMorgan Chase', sector: 'Financials', start: 240, annualReturn: 0.33, vol: 0.22 },
  { symbol: 'GE', name: 'GE Aerospace', sector: 'Industrials', start: 190, annualReturn: 0.36, vol: 0.28 },
  { symbol: 'COST', name: 'Costco Wholesale', sector: 'Consumer Staples', start: 950, annualReturn: 0.28, vol: 0.2 },
  { symbol: 'ORCL', name: 'Oracle Corp.', sector: 'Technology', start: 170, annualReturn: 0.4, vol: 0.38 },
  // Broader, multi-sector universe (some will not meet the return criteria)
  { symbol: 'WMT', name: 'Walmart Inc.', sector: 'Consumer Staples', start: 95, annualReturn: 0.24, vol: 0.18 },
  { symbol: 'XOM', name: 'Exxon Mobil', sector: 'Energy', start: 110, annualReturn: 0.05, vol: 0.24 },
  { symbol: 'CVX', name: 'Chevron Corp.', sector: 'Energy', start: 150, annualReturn: 0.02, vol: 0.23 },
  { symbol: 'UNH', name: 'UnitedHealth Group', sector: 'Healthcare', start: 520, annualReturn: -0.05, vol: 0.28 },
  { symbol: 'JNJ', name: 'Johnson & Johnson', sector: 'Healthcare', start: 150, annualReturn: 0.1, vol: 0.16 },
  { symbol: 'ABBV', name: 'AbbVie Inc.', sector: 'Healthcare', start: 175, annualReturn: 0.2, vol: 0.22 },
  { symbol: 'GS', name: 'Goldman Sachs', sector: 'Financials', start: 580, annualReturn: 0.34, vol: 0.27 },
  { symbol: 'BAC', name: 'Bank of America', sector: 'Financials', start: 44, annualReturn: 0.17, vol: 0.25 },
  { symbol: 'KO', name: 'Coca-Cola Co.', sector: 'Consumer Staples', start: 62, annualReturn: 0.06, vol: 0.14 },
  { symbol: 'PG', name: 'Procter & Gamble', sector: 'Consumer Staples', start: 170, annualReturn: 0.03, vol: 0.15 },
  { symbol: 'CAT', name: 'Caterpillar Inc.', sector: 'Industrials', start: 380, annualReturn: 0.27, vol: 0.28 },
  { symbol: 'RTX', name: 'RTX Corp.', sector: 'Industrials', start: 120, annualReturn: 0.22, vol: 0.2 },
  { symbol: 'NEE', name: 'NextEra Energy', sector: 'Utilities', start: 72, annualReturn: 0.09, vol: 0.2 },
  { symbol: 'VST', name: 'Vistra Corp.', sector: 'Utilities', start: 140, annualReturn: 0.55, vol: 0.5 },
  { symbol: 'AMZN', name: 'Amazon.com', sector: 'Consumer Discretionary', start: 220, annualReturn: 0.16, vol: 0.3 },
  { symbol: 'HD', name: 'Home Depot', sector: 'Consumer Discretionary', start: 390, annualReturn: 0.04, vol: 0.22 },
  { symbol: 'AMT', name: 'American Tower', sector: 'Real Estate', start: 200, annualReturn: -0.02, vol: 0.22 },
  { symbol: 'NEM', name: 'Newmont Corp.', sector: 'Materials', start: 40, annualReturn: 0.65, vol: 0.4 },
  { symbol: 'LIN', name: 'Linde plc', sector: 'Materials', start: 440, annualReturn: 0.08, vol: 0.17 },
];

// Business days from 2 years before 2026-12-23 up to 2026-12-23
const end = new Date('2026-12-23T00:00:00Z');
const start = new Date(end);
start.setUTCFullYear(start.getUTCFullYear() - 2);
const dates = [];
for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
  const day = d.getUTCDay();
  if (day !== 0 && day !== 6) dates.push(d.toISOString().slice(0, 10));
}

const dt = 1 / 252;
const stocks = universe.map((u, i) => {
  const rand = mulberry32(1000 + i * 77);
  const mu = Math.log(1 + u.annualReturn); // log drift per year
  const drift = (mu - 0.5 * u.vol * u.vol) * dt;
  // Simulate, then rescale so the 2-year total return matches the target exactly-ish
  const logs = [0];
  for (let k = 1; k < dates.length; k++) {
    logs.push(logs[k - 1] + drift + u.vol * Math.sqrt(dt) * gaussian(rand));
  }
  const targetTotal = 2 * mu;
  const adj = (targetTotal - logs[logs.length - 1]) / (dates.length - 1);
  const history = dates.map((date, k) => ({
    date,
    close: +(u.start * Math.exp(logs[k] + adj * k)).toFixed(2),
    volume: Math.round(2e6 * (0.6 + rand()) * (1 + Math.abs(k ? logs[k] - logs[k - 1] : 0) * 20)),
  }));
  return { symbol: u.symbol, name: u.name, sector: u.sector, history };
});

const out = path.join(__dirname, '..', '..', 'Data', 'stocks.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ simulated: true, generatedFor: '2024-12-23..2026-12-23', stocks }));
console.log(`Wrote ${stocks.length} stocks x ${dates.length} days to ${out}`);
