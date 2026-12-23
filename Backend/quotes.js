// Live (near real-time) quotes from Yahoo Finance with a short in-memory cache.
const TTL_MS = 30 * 1000;
const cache = new Map(); // symbol -> { at, quote }
let client;

async function getClient() {
  if (!client) {
    const { default: YahooFinance } = await import('yahoo-finance2');
    client = new YahooFinance({ suppressNotices: ['yahooSurvey'] });
  }
  return client;
}

async function getQuotes(symbols) {
  const now = Date.now();
  const stale = symbols.filter((s) => !cache.has(s) || now - cache.get(s).at > TTL_MS);
  if (stale.length) {
    const yf = await getClient();
    const res = await yf.quote(stale);
    for (const q of [].concat(res)) {
      cache.set(q.symbol, {
        at: now,
        quote: {
          symbol: q.symbol,
          price: q.regularMarketPrice,
          change: q.regularMarketChange,
          changePercent: q.regularMarketChangePercent, // already in %
          previousClose: q.regularMarketPreviousClose,
          marketState: q.marketState, // REGULAR, CLOSED, PRE, POST...
          currency: q.currency,
          time: q.regularMarketTime,
        },
      });
    }
  }
  return symbols.map((s) => cache.get(s)?.quote).filter(Boolean);
}

module.exports = { getQuotes };
