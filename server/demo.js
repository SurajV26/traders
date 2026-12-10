import { DAY, localTime, normalizeCandles, shiftDate, weekday } from "./calendar.js";
import { assets, benchmarks, bySymbol } from "./instruments.js";
import { indicators, signalFor } from "./strategy.js";
import { advancePaper, newBook } from "./paper.js";

export const DEMO_TIME = Date.parse("2026-11-20T23:50:00Z");
const DEMO_SOURCE = { name: "Synthetic demo" };
const basePrices = [1438.6, 3149, 937.7, 1537.2, 421.5, 964, 249.33, 181.42, 531.4, 94319, 3077,
  25846, 6804.5, 49118, 26384, 64.82, 88.62];

function sampleCandles(instrument, seed) {
  const rows = [];
  const last = localTime(DEMO_TIME, instrument.zone).date;
  let close = 1;
  for (let offset = -480; offset <= 0; offset++) {
    const date = shiftDate(last, offset);
    if (!instrument.continuous && !weekday(date)) continue;
    const index = rows.length;
    const wave = 0.030 * Math.sin(index * 0.081 + seed / 2) + 0.016 * Math.sin(index * 0.259 + seed);
    const noise = 0.006 * Math.sin(index * 2.21 + seed) + 0.004 * Math.sin(index * 0.731 + seed);
    const open = close + 0.004 * Math.sin(index * 1.47 + seed);
    const volatility = 0.005 + 0.004 * Math.abs(Math.sin(index + seed));
    const falling = [2, 3, 8, 13, 15].includes(seed) && offset > -22;
    const tail = falling ? -0.0045 * (offset + 22) : 0;
    close = 1 + 0.00055 * index + wave + noise + tail;
    const volume = 1_200_000 + 660_000 * (1 + Math.sin(index * 2.13 + seed));
    rows.push([date, open, Math.max(open, close) + volatility, Math.min(open, close) - volatility * 0.86, close, Math.round(volume)]);
  }
  if (seed === 0) {
    const latest = rows.at(-1);
    latest[2] = Math.max(latest[2], latest[4] * 1.015);
    latest[4] = Math.max(latest[4] * 1.003, latest[1] * 1.0105);
    latest[2] = Math.max(latest[2], latest[4] * 1.003);
    latest[5] = 3_280_000;
  }
  const normal = normalizeCandles(rows, instrument, DEMO_TIME);
  const scale = basePrices[seed] / normal.at(-1).close;
  return normal.map((bar) => ({
    ...bar, open: bar.open * scale, high: bar.high * scale, low: bar.low * scale, close: bar.close * scale,
  }));
}

function sampleNews(symbol, now, count = 4) {
  const headlines = symbol ? [
    `${bySymbol.get(symbol).name} trades near a recent range high`,
    `Investors watch ${bySymbol.get(symbol).name} volume into the daily close`,
    "Sector shares move as investors review earnings expectations",
  ] : [
    "Asian equities advance as investors reassess the rate outlook",
    "Oil eases as focus turns to the next supply report",
    "US shares steady ahead of fresh inflation data",
    "Rupee moves in a narrow range against the dollar",
  ];
  const items = headlines.slice(0, count).map((title, index) => ({
    title, url: null, outlet: "Demo scenario", region: symbol ? bySymbol.get(symbol).market : ["Asia", "Global", "US", "India"][index],
    at: new Date(now - (index * 4 + 1) * 3_600_000).toISOString(),
  }));
  return { status: "ready", source: DEMO_SOURCE, items };
}

export function makeDemo() {
  const series = new Map([...assets, ...benchmarks].map((instrument, index) => {
    const candles = sampleCandles(instrument, index);
    return [instrument.symbol, {
      candles, studies: indicators(candles), source: DEMO_SOURCE, status: "ready", issue: null,
      fetchedAt: new Date(DEMO_TIME).toISOString(),
    }];
  }));
  const news = new Map(assets.map((asset) => [asset.symbol, sampleNews(asset.symbol, DEMO_TIME)]));
  const globalNews = sampleNews(null, DEMO_TIME);
  const paper = newBook();
  for (let days = 130; days >= 0; days--) {
    for (const now of [DEMO_TIME - days * DAY - 13 * 3_600_000, DEMO_TIME - days * DAY]) {
      const bounded = new Map([...series].map(([symbol, item]) => {
        const end = item.candles.findLastIndex((candle) => candle.closeAt < now) + 1;
        return [symbol, { ...item, candles: item.candles.slice(0, end), studies: item.studies.slice(0, end) }];
      }));
      const entries = assets.map((asset) => {
        const item = bounded.get(asset.symbol);
        const benchmark = bounded.get(asset.benchmark);
        const signal = signalFor(item, benchmark, bySymbol.get(asset.benchmark).name, news.get(asset.symbol));
        return { asset, series: item, signal };
      });
      advancePaper(paper, entries, now);
    }
  }
  return { series, news, globalNews, paper, scannedAt: new Date(DEMO_TIME).toISOString() };
}
