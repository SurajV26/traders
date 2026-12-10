import { DAY, localTime, session, shiftDate, validOhlc, weekday } from "./calendar.js";
import {
  requestCoinbase, requestCoinbaseCandles, requestGroww, requestGrowwCandles,
  requestYahooChart, SOURCES, yahooRows, yahooSource,
} from "./feeds.js";

const BAR_MS = 5 * 60_000;
const OPEN_REFRESH = 15_000;
const CLOSED_REFRESH = 60_000;
const SKEW_MS = 10_000;
const RETENTION = 420;

function currentSession(asset, now, regular) {
  if (asset.continuous) return { open: true, closeAt: Infinity };
  const { date } = localTime(now, asset.zone);
  const openAt = regular?.start * 1_000;
  const closeAt = regular?.end * 1_000;
  if (openAt > 0 && closeAt > openAt && localTime(openAt, asset.zone).date >= date) {
    return { open: now >= openAt && now < closeAt, openAt, closeAt };
  }
  const usual = session(asset, date);
  return { ...usual, open: weekday(date) && now >= usual.openAt && now < usual.closeAt };
}

const bucket = (time) => Math.floor(time / BAR_MS) * BAR_MS;

function barsFrom(rows, now) {
  const bars = new Map();
  for (const [time, open, high, low, close, volume] of rows) {
    if (!Number.isFinite(time) || time <= 0 || time > now + SKEW_MS || bucket(time) > now || !validOhlc(open, high, low, close)) continue;
    // Yahoo can append one irregular row for the latest trade. Its price is
    // handled by the timestamped quote so it cannot overwrite a full candle.
    if (time !== bucket(time)) continue;
    bars.set(time, { openAt: time, open, high, low, close, volume: Number.isFinite(volume) && volume >= 0 ? volume : null });
  }
  return [...bars.values()].sort((a, b) => a.openAt - b.openAt).slice(-RETENTION);
}

function mergeTrade(candles, previous, trade, hours, now) {
  if (!trade || !hours.open || trade.at < (hours.openAt ?? 0) || trade.at >= hours.closeAt) return candles;
  const openAt = bucket(trade.at);
  if (openAt + BAR_MS <= now || openAt > now) return candles;
  const lastBar = candles.at(-1);
  if (lastBar.openAt > openAt) return candles;
  const existing = lastBar.openAt === openAt ? lastBar : null;
  const observed = previous?.at(-1);
  const prior = observed?.openAt === openAt ? observed : null;
  const forming = {
    openAt, open: existing?.open ?? prior?.open ?? trade.price,
    high: Math.max(existing?.high ?? trade.price, prior?.high ?? trade.price, trade.price),
    low: Math.min(existing?.low ?? trade.price, prior?.low ?? trade.price, trade.price),
    close: trade.price, volume: existing?.volume ?? prior?.volume ?? null,
  };
  return [...(existing ? candles.slice(0, -1) : candles), forming].slice(-RETENTION);
}

function snapshot(asset, data, saved, now) {
  const hours = currentSession(asset, now, data.regular);
  const latest = data.candles.at(-1);
  if (!latest) return null;
  const quote = data.trade;
  const trade = quote?.price > 0 && Number.isFinite(quote.price) && Number.isFinite(quote.at) && quote.at >= latest.openAt
    && quote.at <= now + SKEW_MS ? quote : null;
  const sameSource = saved?.source?.name === data.source.name;
  const candles = mergeTrade(data.candles, sameSource ? saved.candles : null, trade, hours, now);
  const asOf = trade?.at ?? latest.openAt;
  const price = trade?.price ?? latest.close;
  const reference = asset.continuous
    ? candles.findLast((bar) => bar.openAt <= asOf - DAY)?.close
    : candles.find((bar) => bar.openAt >= session(asset, localTime(asOf, asset.zone).date).openAt)?.open;
  const age = Math.max(0, now - asOf);
  const status = !hours.open ? "closed"
    : age <= (trade ? 90_000 : BAR_MS + 90_000) ? "updating"
      : age <= 20 * 60_000 ? "delayed" : "stale";
  return {
    symbol: asset.symbol, currency: asset.currency, source: data.source, candles, asOf, price, isTrade: Boolean(trade),
    change: reference ? (price / reference - 1) * 100 : null,
    status, marketOpen: hours.open, sessionCloseAt: Number.isFinite(hours.closeAt) ? hours.closeAt : null,
    refreshMs: hours.open ? OPEN_REFRESH : CLOSED_REFRESH,
    intervalMinutes: BAR_MS / 60_000, checkedAt: now, issue: null,
  };
}

function growwTime(time) {
  if (Number.isFinite(time)) return time * 1_000;
  if (typeof time !== "string") return NaN;
  const stamp = time.replace(" ", "T");
  return Date.parse(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(stamp) ? stamp : `${stamp}+05:30`);
}

export function createIntraday({ fetcher = fetch, growwToken, clock = Date.now } = {}) {
  const cache = new Map();
  const history = new Map();
  const inFlight = new Map();

  async function cachedHistory(asset, now, load) {
    const old = history.get(asset.symbol);
    if (old && now - old.at < CLOSED_REFRESH) return old.rows;
    try {
      const rows = await load();
      if (!rows.length) throw new Error("No intraday candles");
      history.set(asset.symbol, { at: now, rows });
      return rows;
    } catch (error) {
      if (old) return old.rows;
      throw error;
    }
  }

  async function coinbase(asset, now) {
    const end = bucket(now);
    const [rows, quote] = await Promise.all([
      cachedHistory(asset, now, () => requestCoinbaseCandles(fetcher, asset, {
        start: new Date(end - 290 * BAR_MS).toISOString(),
        end: new Date(now).toISOString(),
        granularity: "300",
      })),
      requestCoinbase(fetcher, asset, "ticker").catch(() => null),
    ]);
    return {
      source: SOURCES.coinbase, candles: barsFrom(rows, now),
      trade: quote && { at: Date.parse(quote.time), price: Number(quote.price) },
    };
  }

  async function groww(asset, now) {
    const { date, clock: time } = localTime(now, asset.zone);
    const [rows, quote] = await Promise.all([
      cachedHistory(asset, now, () => requestGrowwCandles(fetcher, growwToken, asset,
        `${shiftDate(date, -7)} 00:00:00`, `${date} ${time}:00`, "5minute")),
      requestGroww(fetcher, growwToken, "/v1/live-data/quote", {
        exchange: "NSE", segment: "CASH", trading_symbol: asset.ticker,
      }).catch(() => null),
    ]);
    return {
      source: SOURCES.groww, candles: barsFrom(rows.map(([time, ...values]) => [growwTime(time), ...values]), now),
      trade: quote && { at: quote.last_trade_time, price: quote.last_price },
    };
  }

  function yahoo(asset, now) {
    return requestYahooChart(fetcher, asset, { range: "5d", interval: "5m" }, (chart) => ({
      source: yahooSource(asset.symbol), candles: barsFrom(yahooRows(chart), now),
      trade: { at: chart.meta?.regularMarketTime * 1_000, price: chart.meta?.regularMarketPrice },
      regular: chart.meta?.currentTradingPeriod?.regular,
    }));
  }

  async function refresh(asset, started, old) {
    const providers = [];
    if (asset.continuous) providers.push(coinbase);
    if (growwToken && asset.groww) providers.push(groww);
    providers.push(yahoo);

    let best = null;
    for (const load of providers) {
      try {
        const data = await load(asset, started);
        const result = snapshot(asset, data, old, clock());
        if (result && (!best || result.asOf >= best.asOf)) best = result;
        if (best?.status === "updating" || best?.status === "closed") break;
      } catch {
        // Another configured provider may still have actual prices.
      }
    }
    if (best && (!old?.asOf || best.asOf >= old.asOf)) return best;
    const now = clock();
    const { open, closeAt } = currentSession(asset, now);
    return {
      source: null, candles: [], asOf: null, price: null, change: null, isTrade: false, ...old,
      symbol: asset.symbol, currency: asset.currency, checkedAt: now, marketOpen: open,
      sessionCloseAt: Number.isFinite(closeAt) ? closeAt : null, intervalMinutes: BAR_MS / 60_000,
      status: old?.candles.length ? "stale" : "unavailable", refreshMs: open ? OPEN_REFRESH : CLOSED_REFRESH,
      issue: "The market feed is unavailable. Retrying automatically.",
    };
  }

  return (asset) => {
    const { symbol } = asset;
    const running = inFlight.get(symbol);
    if (running) return running;
    const now = clock();
    const old = cache.get(symbol);
    if (old && now - old.checkedAt < old.refreshMs) return Promise.resolve(old);
    const load = refresh(asset, now, old).then((data) => {
      cache.set(symbol, data);
      return data;
    }).finally(() => inFlight.delete(symbol));
    inFlight.set(symbol, load);
    return load;
  };
}
