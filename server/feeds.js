import { expectedDate, localTime, normalizeCandles, shiftDate } from "./calendar.js";

export const SOURCES = {
  yahoo: { name: "Yahoo Finance", url: "https://finance.yahoo.com" },
  groww: { name: "Groww", url: "https://groww.in/trade-api/docs/curl/backtesting" },
  gdelt: { name: "GDELT", url: "https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/" },
  google: { name: "Google News", url: "https://news.google.com" },
  coinbase: { name: "Coinbase Exchange", url: "https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles" },
  cnbc: { name: "CNBC World News", url: "https://www.cnbc.com/world/" },
};

export async function requestFeed(fetcher, url, headers = {}) {
  const response = await fetcher(url, {
    headers, signal: AbortSignal.timeout(5_000), redirect: "error",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

export function yahooRows(result) {
  const quote = result?.indicators?.quote?.[0];
  if (!quote || !Array.isArray(result.timestamp)) throw new Error("No Yahoo candles");
  return result.timestamp.flatMap((seconds, i) => Number.isFinite(seconds) ? [[
    seconds * 1_000, quote.open?.[i], quote.high?.[i],
    quote.low?.[i], quote.close?.[i], quote.volume?.[i],
  ]] : []);
}

function yahooCandles(result, instrument, now) {
  const zone = instrument.utcDate ? "UTC" : instrument.zone;
  const rows = yahooRows(result).map(([time, ...values]) => [localTime(time, zone).date, ...values]);
  const end = result.meta?.currentTradingPeriod?.regular?.end * 1_000;
  const regularEnd = !instrument.continuous && !instrument.utcDate && Number.isFinite(end)
    && localTime(end, zone).date === localTime(now, zone).date ? end : undefined;
  return { candles: normalizeCandles(rows, instrument, now, regularEnd), regularEnd };
}

export function yahooSource(symbol) {
  return { ...SOURCES.yahoo, url: `https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}/` };
}

export async function requestYahooChart(fetcher, instrument, params, read) {
  for (const host of ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]) {
    try {
      const url = new URL(`https://${host}/v8/finance/chart/${encodeURIComponent(instrument.symbol)}`);
      url.search = new URLSearchParams({ ...params, includePrePost: "false" });
      const response = await requestFeed(fetcher, url, { Accept: "application/json", "User-Agent": "AxiomMarketDesk/1.0" });
      const body = await response.json();
      const data = read(body?.chart?.result?.[0]);
      if (data.candles.length) return data;
    } catch {
      // The two chart hosts can fail independently.
    }
  }
  throw new Error("Yahoo Finance unavailable");
}

export async function requestGroww(fetcher, token, pathname, params) {
  const url = new URL(pathname, "https://api.groww.in");
  url.search = new URLSearchParams(params);
  const response = await requestFeed(fetcher, url, {
    Accept: "application/json", Authorization: `Bearer ${token}`, "X-API-VERSION": "1.0",
  });
  const data = await response.json();
  if (data.status !== "SUCCESS" || !data.payload) throw new Error("Groww data unavailable");
  return data.payload;
}

export async function requestGrowwCandles(fetcher, token, instrument, start, end, interval) {
  const payload = await requestGroww(fetcher, token, "/v1/historical/candles", {
    exchange: "NSE", segment: "CASH", groww_symbol: instrument.groww,
    start_time: start, end_time: end, candle_interval: interval,
  });
  if (!Array.isArray(payload.candles)) throw new Error("No Groww candles");
  return payload.candles.filter(Array.isArray);
}

function growwDate(value) {
  if (Number.isFinite(value)) return localTime(value * 1_000, "Asia/Kolkata").date;
  if (typeof value !== "string") return null;
  if (/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?)?$/.test(value)) return value.slice(0, 10);
  const epoch = Date.parse(value);
  return Number.isFinite(epoch) ? localTime(epoch, "Asia/Kolkata").date : null;
}

async function groww(fetcher, token, instrument, now, historyCache) {
  const { date, clock } = localTime(now, instrument.zone);
  const rows = [];
  for (const [from, until] of [[-160, 0], [-320, -160], [-480, -320]]) {
    const start = shiftDate(date, from);
    const end = shiftDate(date, until);
    const key = `${instrument.symbol}:${start}`;
    if (until && historyCache.has(key)) {
      rows.push(...historyCache.get(key));
      continue;
    }
    const candles = await requestGrowwCandles(fetcher, token, instrument,
      `${start} 00:00:00`, `${end} ${until ? "23:59" : clock}:00`, "1day");
    const batch = candles.map(([time, ...values]) => [growwDate(time), ...values]);
    if (until) historyCache.set(key, batch);
    rows.push(...batch);
  }
  return { candles: normalizeCandles(rows, instrument, now) };
}

export async function requestCoinbase(fetcher, instrument, resource, params) {
  const url = new URL(`https://api.exchange.coinbase.com/products/${instrument.symbol}/${resource}`);
  url.search = new URLSearchParams(params);
  const response = await requestFeed(fetcher, url, { Accept: "application/json", "User-Agent": "AxiomMarketDesk/1.0" });
  return response.json();
}

export async function requestCoinbaseCandles(fetcher, instrument, params) {
  const rows = await requestCoinbase(fetcher, instrument, "candles", params);
  if (!Array.isArray(rows)) throw new Error("No Coinbase candles");
  return rows.filter(Array.isArray).flatMap(([time, low, high, open, close, volume]) =>
    Number.isFinite(time) ? [[time * 1_000, open, high, low, close, volume]] : []);
}

async function coinbase(fetcher, instrument, now) {
  const { date } = localTime(now, "UTC");
  const windows = [[-480, -240], [-240, 0]];
  const batches = await Promise.all(windows.map(async ([start, end]) => {
    const rows = await requestCoinbaseCandles(fetcher, instrument, {
      start: `${shiftDate(date, start)}T00:00:00Z`, end: `${shiftDate(date, end)}T00:00:00Z`, granularity: "86400",
    });
    return rows.map(([time, ...values]) => [localTime(time, "UTC").date, ...values]);
  }));
  return { candles: normalizeCandles(batches.flat(), instrument, now) };
}

function feedResult(instrument, data, source, now) {
  const latest = data.candles.at(-1);
  if (!latest) throw new Error("No completed candles");
  const fresh = latest.date >= expectedDate(instrument, now, data.regularEnd);
  return {
    candles: data.candles, source, fetchedAt: new Date(now).toISOString(),
    status: fresh ? "ready" : "stale",
    issue: fresh ? null : "Latest scheduled close is missing. The exchange may be closed for a holiday.",
  };
}

export function createPriceLoader({ fetcher = fetch, growwToken = "" } = {}) {
  const previous = new Map();
  const historyCache = new Map();
  let cacheDate;
  return async (instrument, now) => {
    let growwResult;
    if (growwToken && instrument.groww) {
      const date = localTime(now, "Asia/Kolkata").date;
      if (date !== cacheDate) historyCache.clear();
      cacheDate = date;
      try {
        const data = await groww(fetcher, growwToken, instrument, now, historyCache);
        growwResult = feedResult(instrument, data, SOURCES.groww, now);
        if (growwResult.status === "ready" && data.candles.length >= 55) {
          previous.set(instrument.symbol, growwResult);
          return growwResult;
        }
      } catch {
        // An expired token or subscription issue falls back to the public source.
      }
    }
    let result;
    try {
      const data = await requestYahooChart(fetcher, instrument, { range: "2y", interval: "1d" },
        (chart) => yahooCandles(chart, instrument, now));
      result = feedResult(instrument, data, yahooSource(instrument.symbol), now);
      if (growwResult?.candles.at(-1).date > result.candles.at(-1).date) result = growwResult;
    } catch {
      result = growwResult;
    }
    if (instrument.continuous && (result?.status !== "ready" || result.candles.length < 80)) {
      const saved = previous.get(instrument.symbol);
      if (saved?.source === SOURCES.coinbase && saved.candles.at(-1).date === expectedDate(instrument, now)) return saved;
      try {
        const alternate = feedResult(instrument, await coinbase(fetcher, instrument, now), SOURCES.coinbase, now);
        if (!result || alternate.candles.at(-1).date > result.candles.at(-1).date
          || (alternate.status === "ready" && alternate.candles.length >= 80)) result = alternate;
      } catch {
        // Keep the Yahoo snapshot, if one exists, with its original freshness status.
      }
    }
    if (result) {
      previous.set(instrument.symbol, result);
      return result;
    }
    const saved = previous.get(instrument.symbol);
    return {
      ...saved, candles: saved?.candles ?? [],
      status: saved ? "stale" : "unavailable",
      issue: "Price source could not be reached or returned no completed candles.",
    };
  };
}
