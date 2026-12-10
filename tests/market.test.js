import assert from "node:assert/strict";
import { mkdtempSync, rmdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { test } from "node:test";
import { DAY, expectedDate, normalizeCandles } from "../server/calendar.js";
import { DEMO_TIME, makeDemo } from "../server/demo.js";
import { createPriceLoader } from "../server/feeds.js";
import { bySymbol } from "../server/instruments.js";
import { localApi } from "../server/local-api.js";
import { createIntraday } from "../server/intraday.js";
import { createHeatmap } from "../server/agent.js";
import { openAuth } from "../server/auth.js";
import { createMarket } from "../server/market.js";
import { openMonitorStore } from "../server/monitor-store.js";
import { advancePaper, newBook, openPaperStore, setEntries } from "../server/paper.js";
import { priceExit } from "../server/strategy.js";

const symbol = "RELIANCE.NS";
const asset = bySymbol.get(symbol);
const synthetic = makeDemo();

function yahooPayload(candles) {
  const quote = Object.fromEntries(["open", "high", "low", "close", "volume"].map((field) => [field, candles.map((bar) => bar[field])]));
  return { chart: { result: [{ timestamp: candles.map((bar) => bar.openAt / 1_000), indicators: { quote: [quote] } }] } };
}

function reportAt(now, title) {
  return `<rss><channel><item><title>${title} - Test outlet</title><link>https://example.com/news</link><source>Test outlet</source><pubDate>${new Date(now - 3_600_000).toUTCString()}</pubDate></item></channel></rss>`;
}

test("normalization drops the unfinished candle, malformed rows and duplicates", () => {
  const early = Date.parse("2026-11-20T09:58:00Z");
  const rows = [
    ["2026-11-19", 90, 100, 85, 95, 1000],
    ["2026-11-19", 92, 100, 85, 97, 1000],
    ["2026-11-20", 99, 103, 97, 100, 1200],
    ["2026-11-18", 99, 98, 97, 100, 1200],
  ];
  assert.deepEqual(normalizeCandles(rows, asset, early).map((bar) => bar.close), [97]);
  assert.deepEqual(normalizeCandles(rows, asset, early + 20 * 60_000).map((bar) => bar.close), [97, 100]);
  assert.equal(expectedDate(asset, Date.parse("2026-11-22T12:00:00Z")), "2026-11-20");
});

test("the scanner uses price and headline providers, blocks a flagged buy, and displays stale closes as WAIT", async () => {
  let now = DEMO_TIME;
  let fail = false;
  let headline = "Reliance Industries reviews its quarter";
  const visits = new Set();
  const fetcher = async (url) => {
    visits.add(url.hostname);
    if (url.hostname.endsWith("finance.yahoo.com")) {
      if (fail) return new Response("", { status: 429 });
      const instrument = decodeURIComponent(url.pathname.split("/").at(-1));
      return Response.json(yahooPayload(synthetic.series.get(instrument).candles));
    }
    if (url.hostname === "api.gdeltproject.org") return new Response("", { status: 503 });
    if (url.hostname === "news.google.com") return new Response(reportAt(now, headline));
    return new Response("", { status: 503 });
  };
  const market = createMarket({ path: ":memory:", clock: () => now, fetcher });
  try {
    const started = market.scan();
    assert.equal(market.scan(), started);
    await started;
    const before = await market.analysis(symbol, "market");
    assert.equal(before.signal.action, "BUY");
    assert.equal(before.quote.source.name, "Yahoo Finance");
    assert.equal(before.news.items[0].outlet, "Test outlet");
    assert.equal(market.paper("market").fills.length, 0);
    assert.ok(market.paper("market").pending.some((item) => item.symbol === symbol));

    headline = "Reliance Industries faces regulatory investigation";
    now += 16 * 60_000;
    await market.scan();
    const flagged = await market.analysis(symbol, "market");
    assert.equal(flagged.signal.action, "WAIT");
    assert.match(flagged.riskHeadline.title, /regulatory investigation/);
    assert.ok(market.paper("market").pending.every((item) => item.symbol !== symbol));

    fail = true;
    now += 16 * 60_000;
    await market.scan();
    const outage = await market.analysis(symbol, "market");
    assert.equal(outage.quote.status, "stale");
    assert.equal(outage.quote.close, before.quote.close);
    assert.equal(outage.signal.action, "WAIT");
    assert.equal(outage.signal.plan, null);
    assert.ok(visits.has("query2.finance.yahoo.com"));
    assert.ok(visits.has("api.gdeltproject.org"));
  } finally {
    market.close();
  }
});

test("Groww daily candles use the current route, cash segment and bearer auth", async () => {
  const bars = synthetic.series.get(symbol).candles;
  const fetcher = async (url, { headers }) => {
    assert.equal(url.pathname, "/v1/historical/candles");
    assert.equal(url.searchParams.get("candle_interval"), "1day");
    assert.equal(url.searchParams.get("groww_symbol"), "NSE-RELIANCE");
    assert.equal(url.searchParams.get("segment"), "CASH");
    assert.equal(headers.Authorization, "Bearer local-test");
    const candles = bars.filter((bar) => bar.date >= url.searchParams.get("start_time").slice(0, 10)
      && bar.date <= url.searchParams.get("end_time").slice(0, 10));
    return Response.json({ status: "SUCCESS", payload: { candles: candles.map((bar) =>
      [`${bar.date}T09:15:00`, bar.open, bar.high, bar.low, bar.close, bar.volume]) } });
  };
  const load = createPriceLoader({ fetcher, growwToken: "local-test" });
  const result = await load(asset, DEMO_TIME);
  assert.equal(result.source.name, "Groww");
  assert.equal(result.status, "ready");
  assert.equal(result.candles.at(-1).close, bars.at(-1).close);
});

test("the crypto fallback accepts completed Coinbase candles and retains the same UTC close", async () => {
  const bitcoin = bySymbol.get("BTC-USD");
  const bars = synthetic.series.get(bitcoin.symbol).candles;
  let coinbaseCalls = 0;
  const load = createPriceLoader({ fetcher: async (url) => {
    if (url.hostname.endsWith("finance.yahoo.com")) return Response.json(yahooPayload(bars.slice(0, -2)));
    assert.equal(url.pathname, "/products/BTC-USD/candles");
    assert.equal(url.searchParams.get("granularity"), "86400");
    coinbaseCalls++;
    const from = Date.parse(url.searchParams.get("start"));
    const until = Date.parse(url.searchParams.get("end"));
    return Response.json(bars.filter((bar) => bar.openAt >= from && bar.openAt < until)
      .map((bar) => [bar.openAt / 1_000, bar.low, bar.high, bar.open, bar.close, bar.volume]).reverse());
  } });
  const newest = await load(bitcoin, DEMO_TIME);
  assert.equal(newest.source.name, "Coinbase Exchange");
  assert.equal(newest.candles.at(-1).date, bars.at(-1).date);
  assert.equal(newest.status, "ready");
  assert.equal(await load(bitcoin, DEMO_TIME + 60_000), newest);
  assert.equal(coinbaseCalls, 2);
});

test("paper fills queue after the signal, are idempotent, and use the conservative intraday exit", () => {
  const times = [Date.parse("2026-11-23T12:00:00+05:30"), Date.parse("2026-11-24T12:00:00+05:30")];
  const rows = [["2026-11-23", 98, 102, 96, 100, 1000], ["2026-11-24", 100, 130, 80, 105, 1500]];
  const candles = normalizeCandles(rows, asset, times[1] + 4 * 3_600_000);
  const book = newBook();
  const plan = { reference: 100, atr: 4 };
  const first = { asset, signal: { action: "BUY", plan, asOf: candles[0].date }, series: { status: "ready", candles: candles.slice(0, 1) } };
  advancePaper(book, [first], times[0] + 4 * 3_600_000);
  assert.equal(book.fills.length, 0);
  const second = { asset, signal: { action: "WAIT" }, series: { status: "ready", candles } };
  advancePaper(book, [second], times[1] + 4 * 3_600_000);
  advancePaper(book, [second], times[1] + 4 * 3_600_000);
  assert.deepEqual(book.fills.map((fill) => fill.side), ["BUY", "SELL"]);
  assert.equal(book.fills[1].reason, "Stop");
  assert.ok(book.fills[1].pnl < 0);
  assert.equal(book.fills[0].date, "2026-11-24");
  assert.equal(priceExit({ stop: 92, target: 116 }, { open: 90, high: 118, low: 88 }).price, 90);
});

test("a persisted pause clears queued buys across restarts", () => {
  const folder = mkdtempSync(join(tmpdir(), "axiom-test-"));
  const path = join(folder, "paper.sqlite");
  let db;
  try {
    db = openPaperStore(path);
    db.update((state) => {
      state.pending[symbol] = { action: "BUY", queuedAt: DEMO_TIME - DAY };
      return setEntries(state, false);
    });
    db.close();
    db = null;
    db = openPaperStore(path);
    assert.equal(db.read().enabled, false);
    assert.deepEqual(db.read().pending, {});
  } finally {
    db?.close();
    rmSync(path, { force: true });
    rmSync(`${path}-shm`, { force: true });
    rmSync(`${path}-wal`, { force: true });
    rmdirSync(folder);
  }
});

async function call(middleware, method, url, body, headers = {}) {
  const req = Object.assign(Readable.from(body ? [Buffer.from(body)] : []), {
    url, method, socket: { remoteAddress: "127.0.0.1" }, headers: { host: "127.0.0.1:5173", ...headers },
  });
  let status, result, responseHeaders;
  await middleware(req, {
    writeHead(code, headers) { status = code; responseHeaders = headers; },
    end(data) { result = JSON.parse(data); },
    setHeader() {},
  }, () => { throw new Error("Unexpected fallthrough"); });
  return { status, result, headers: responseHeaders };
}

test("local login protects the feeds and agent, rejects a second owner and revokes sessions", async () => {
  const market = createMarket({ path: ":memory:", fetcher: async () => new Response("", { status: 503 }) });
  const auth = openAuth(":memory:");
  const intraday = createIntraday({ fetcher: async () => new Response("", { status: 503 }) });
  const monitor = openMonitorStore(":memory:");
  const middleware = localApi({ market, intraday, auth, monitor, heatmap: createHeatmap({ market, intraday }) });
  const json = { "content-type": "application/json" };
  const credentials = JSON.stringify({ username: "qa-owner", password: "qa-login-example-578" });
  try {
    const fresh = await call(middleware, "GET", "/api/auth/session");
    assert.deepEqual(fresh.result, { authenticated: false, needsSetup: true, username: null });
    for (const path of ["/api/market", "/api/instruments", "/api/intraday?symbol=RELIANCE.NS", "/api/agent?symbol=RELIANCE.NS", "/api/heatmap", "/api/monitor"]) {
      assert.equal((await call(middleware, "GET", path)).status, 401);
    }
    const onboard = await call(middleware, "POST", "/api/auth/setup", credentials, json);
    assert.equal(onboard.status, 200);
    const session = onboard.headers["Set-Cookie"];
    assert.match(session, /HttpOnly/);
    assert.match(session, /SameSite=Strict/);
    const signedIn = { cookie: session.split(";")[0] };
    assert.equal((await call(middleware, "POST", "/api/auth/setup", credentials, json)).status, 409);
    assert.equal((await call(middleware, "POST", "/api/auth/login", '{"username":"qa-owner","password":"wrong"}', json)).status, 401);
    assert.equal((await call(middleware, "GET", "/api/auth/session", "", signedIn)).result.username, "qa-owner");

    const demo = await call(middleware, "GET", "/api/market?mode=demo", "", signedIn);
    assert.equal(demo.status, 200);
    assert.equal(demo.result.mode, "demo");
    assert.ok(demo.result.buyCount > 0 && demo.result.sellCount > 0);
    const example = await call(middleware, "GET", "/api/analysis?mode=demo&symbol=RELIANCE.NS", "", signedIn);
    assert.ok(example.result.candles.length > 200 && example.result.backtest.closed > 0);
    const offline = await call(middleware, "GET", "/api/market", "", signedIn);
    assert.equal(offline.result.readyCount, 0);
    assert.ok(offline.result.rows.every((item) => item.action === "WAIT" && item.close === null));
    const catalog = await call(middleware, "GET", "/api/instruments", "", signedIn);
    assert.equal(catalog.status, 200);
    assert.equal(new Set(catalog.result.rows.map((row) => row.symbol)).size, catalog.result.rows.length);
    assert.ok(catalog.result.rows.length >= 100);
    assert.ok(catalog.result.markets.every((group) => catalog.result.rows.some((row) => row.market === group)));
    const page = await call(middleware, "GET", "/api/heatmap?symbols=GC%3DF,RELIANCE.BO", "", signedIn);
    assert.equal(page.status, 200);
    assert.deepEqual(page.result.rows.map((row) => [row.symbol, row.status]), [["GC=F", "unavailable"], ["RELIANCE.BO", "unavailable"]]);
    assert.equal((await call(middleware, "GET", "/api/heatmap?symbols=GC%3DF,GC%3DF", "", signedIn)).status, 400);
    assert.equal((await call(middleware, "GET", "/api/heatmap?symbols=MISSING", "", signedIn)).status, 404);
    const expanded = await call(middleware, "GET", "/api/analysis?symbol=7203.T", "", signedIn);
    assert.equal(expanded.result.asset.name, "Toyota Motor");
    assert.deepEqual(expanded.result.candles, []);
    const startedAt = Date.now();
    const plan = { entry: 100, stop: 90, target: 110, startedAt, reviewAt: startedAt + 60_000 };
    const track = (symbol, setup, headers = { ...signedIn, ...json }) =>
      call(middleware, "POST", "/api/positions", JSON.stringify({ symbol, plan: setup }), headers);
    assert.equal((await track("AAPL", plan, json)).status, 401);
    assert.equal((await track("AAPL", plan, { ...signedIn, ...json, origin: "https://example.com" })).status, 403);
    assert.equal((await track("GC=F", plan)).status, 400);
    const tracked = await track("AAPL", plan);
    assert.equal(tracked.status, 200);
    const id = tracked.result.position.id;
    assert.equal((await track("AAPL", plan)).result.position.id, id);
    assert.equal((await track("AAPL", { ...plan, startedAt: startedAt + 1 })).status, 409);
    assert.equal((await call(middleware, "GET", "/api/monitor", "", signedIn)).result.positions[0].symbol, "AAPL");
    assert.equal((await call(middleware, "DELETE", `/api/positions?id=${id}`, "", signedIn)).status, 200);
    assert.deepEqual((await call(middleware, "GET", "/api/monitor", "", signedIn)).result.positions, []);
    assert.equal((await call(middleware, "GET", "/api/paper", "", signedIn)).status, 404);
    assert.equal((await call(middleware, "GET", "/api/intraday?symbol=MISSING", "", signedIn)).status, 404);
    assert.equal((await call(middleware, "GET", "/api/intraday?symbol=RELIANCE.NS&mode=demo", "", signedIn)).status, 400);
    assert.equal((await call(middleware, "GET", "/api/intraday?symbol=RELIANCE.NS", "", signedIn)).result.status, "unavailable");
    assert.equal((await call(middleware, "POST", "/api/scan", "", { ...signedIn, origin: "https://example.com" })).status, 403);
    assert.equal((await call(middleware, "POST", "/api/auth/logout", "", signedIn)).status, 200);
    assert.equal((await call(middleware, "GET", "/api/market", "", signedIn)).status, 401);
  } finally {
    market.close();
    auth.close();
    monitor.close();
  }
});
