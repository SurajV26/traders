import assert from "node:assert/strict";
import { test } from "node:test";
import { bySymbol } from "../server/instruments.js";
import { createIntraday } from "../server/intraday.js";
import { chartWindow, panWindow, zoomWindow } from "../src/market/chart-view.js";

const reliance = bySymbol.get("RELIANCE.NS");
const minute = 60_000;
const firstTrade = Date.parse("2026-12-10T13:01:00+05:30");

function yahooChart({ at, price }) {
  const bucket = firstTrade - 6 * minute;
  return {
    chart: { result: [{
      meta: {
        regularMarketTime: at / 1_000, regularMarketPrice: price,
        currentTradingPeriod: { regular: {
          start: Date.parse("2026-12-10T09:15:00+05:30") / 1_000,
          end: Date.parse("2026-12-10T15:30:00+05:30") / 1_000,
        } },
      },
      timestamp: [bucket / 1_000, (bucket + 5 * minute) / 1_000, at / 1_000],
      indicators: { quote: [{ open: [99, 100, price], high: [101, 100, price], low: [98, 99, price], close: [100, 100, price], volume: [1_000, 200, 0] }] },
    }] },
  };
}

test("intraday refresh shares requests, updates the forming candle and recovers from outages", async () => {
  let now = firstTrade;
  let price = 101;
  let outage = true;
  let calls = 0;
  const read = createIntraday({ clock: () => now, fetcher: async (url) => {
    calls++;
    assert.equal(url.searchParams.get("interval"), "5m");
    assert.equal(url.searchParams.get("includePrePost"), "false");
    return outage ? new Response("", { status: 503 }) : Response.json(yahooChart({ at: now, price }));
  } });

  assert.equal((await read(reliance)).status, "unavailable");
  now += 15_000;
  outage = false;
  const first = read(reliance);
  assert.equal(first, read(reliance));
  const ready = await first;
  assert.equal(ready.status, "updating");
  assert.equal(ready.asOf, now);
  assert.equal(ready.refreshMs, 15_000);
  assert.equal(ready.candles.length, 2);
  assert.equal(ready.candles.at(-1).close, 101);
  assert.equal(await read(reliance), ready);
  assert.equal(calls, 3);

  now += 15_000;
  price = 99.5;
  const refreshed = await read(reliance);
  assert.equal(refreshed.candles.at(-1).close, 99.5);
  assert.equal(refreshed.candles.at(-1).open, 100);
  assert.equal(refreshed.candles.at(-1).high, 101);
  assert.ok(refreshed.asOf > ready.asOf);

  now += 15_000;
  outage = true;
  const cached = await read(reliance);
  assert.equal(cached.status, "stale");
  assert.equal(cached.price, refreshed.price);
  assert.equal(cached.asOf, refreshed.asOf);
  assert.deepEqual(cached.candles, refreshed.candles);
});

test("equities report delayed prices while open and preserve the last chart after close", async () => {
  let now = firstTrade + 5 * minute;
  const read = createIntraday({
    clock: () => now,
    fetcher: async () => Response.json(yahooChart({ at: firstTrade, price: 101 })),
  });
  const delayed = await read(reliance);
  assert.equal(delayed.status, "delayed");
  assert.equal(delayed.refreshMs, 15_000);
  now = Date.parse("2026-12-10T15:32:00+05:30");
  const closed = await read(reliance);
  assert.equal(closed.status, "closed");
  assert.equal(closed.refreshMs, 60_000);
  assert.equal(closed.asOf, delayed.asOf);
  assert.equal(closed.price, delayed.price);
});

test("crypto ticks update outside equity hours while recent candle history is reused", async () => {
  const btc = bySymbol.get("BTC-USD");
  let now = Date.parse("2026-12-12T13:01:00Z");
  let historyReads = 0;
  const read = createIntraday({ clock: () => now, fetcher: async (url) => {
    if (url.pathname.endsWith("/ticker")) return Response.json({ time: new Date(now).toISOString(), price: "65818.17" });
    assert.equal(url.searchParams.get("granularity"), "300");
    historyReads++;
    return Response.json([[Math.floor(now / (5 * minute)) * 300 - 300, 65_800, 66_000, 65_850, 65_820, 7]]);
  } });
  const ready = await read(btc);
  assert.equal(ready.source.name, "Coinbase Exchange");
  assert.equal(ready.price, 65_818.17);
  assert.ok(ready.marketOpen);
  assert.equal(ready.candles.at(-1).volume, null);
  now += 15_000;
  assert.equal((await read(btc)).asOf, now);
  assert.equal(historyReads, 1);
});

test("zoom is bounded and timeline browsing stays anchored when candles arrive", () => {
  const candles = Array.from({ length: 100 }, (_, index) => ({ openAt: 1_000 + index * 5 * minute }));
  const zoomed = zoomWindow(candles, null, 48, 0.5, 1);
  const latest = chartWindow(candles, zoomed, 48);
  assert.deepEqual(latest, { count: 24, start: 76, end: 100, follows: true });
  const older = panWindow(candles, zoomed, 48, -12);
  const oldWindow = chartWindow(candles, older, 48);
  const updated = [...candles.slice(1), { openAt: candles.at(-1).openAt + 5 * minute }];
  const anchored = chartWindow(updated, older, 48);
  assert.equal(anchored.follows, false);
  assert.equal(updated[anchored.end - 1].openAt, candles[oldWindow.end - 1].openAt);
  assert.equal(chartWindow(updated, zoomed, 48).end, updated.length);
  assert.equal(chartWindow(updated, zoomWindow(updated, older, 48, 0.1, 0.5), 48).count, 8);
  assert.equal(chartWindow(updated, zoomWindow(updated, older, 48, 20, 0.5), 48).count, 100);
});
