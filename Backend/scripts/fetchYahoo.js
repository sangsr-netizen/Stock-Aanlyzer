// Downloads ~2 years of REAL daily prices from Yahoo Finance into Data/stocks.json.
// CLI:  npm run fetch-data      Module: require('./scripts/fetchYahoo').refreshData()
const fs = require('fs');
const path = require('path');
const universe = require('../universe');

const OUT = path.join(__dirname, '..', '..', 'Data', 'stocks.json');
const iso = (d) => d.toISOString().slice(0, 10);
let running = false;

async function refreshData(log = console) {
  if (running) return { skipped: true };
  running = true;
  try {
    const today = new Date();
    const from = new Date(today);
    from.setUTCFullYear(from.getUTCFullYear() - 2);
    const { default: YahooFinance } = await import('yahoo-finance2');
    const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

    const stocks = [];
    const failed = [];
    for (const u of universe) {
      try {
        const res = await yahooFinance.chart(u.symbol, { period1: iso(from), period2: iso(today), interval: '1d' });
        const history = res.quotes
          .filter((q) => q.close != null)
          .map((q) => ({ date: iso(q.date), close: +q.close.toFixed(2), volume: q.volume || 0 }));
        if (history.length < 200) throw new Error(`only ${history.length} data points`);
        stocks.push({ ...u, history });
        log.log(`✓ ${u.symbol.padEnd(5)} ${history.length} days (${history[0].date} → ${history.at(-1).date})`);
      } catch (e) {
        failed.push(u.symbol);
        log.warn(`✗ ${u.symbol}: ${e.message}`);
      }
      await new Promise((r) => setTimeout(r, 300)); // be polite to Yahoo
    }

    if (stocks.length === 0) throw new Error('No data fetched; existing Data/stocks.json left untouched.');
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    const tmp = `${OUT}.tmp`; // write then rename so readers never see a half-written file
    fs.writeFileSync(tmp, JSON.stringify({
      simulated: false,
      source: 'Yahoo Finance (yahoo-finance2)',
      fetchedAt: new Date().toISOString(),
      stocks,
    }));
    fs.renameSync(tmp, OUT);
    log.log(`Wrote ${stocks.length} stocks${failed.length ? `; failed: ${failed.join(', ')}` : ''}`);
    return { ok: stocks.length, failed };
  } finally {
    running = false;
  }
}

if (require.main === module) {
  refreshData().catch((e) => { console.error(e.message); process.exit(1); });
}
module.exports = { refreshData, OUT };
