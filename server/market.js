import { assets, benchmarks, instruments, bySymbol, listedBySymbol, assetInfo } from "./instruments.js";
import { nextEligibleOpen } from "./calendar.js";
import { createPriceLoader, SOURCES } from "./feeds.js";
import { createNewsLoader, headlineRisk } from "./news.js";
import { backtest, benchmarkTrend, indicators, signalFor, technicalAction } from "./strategy.js";
import { makeDemo } from "./demo.js";
import { advancePaper, openPaperStore, paperSize, paperView, setEntries, STARTING_CASH } from "./paper.js";

export const SCAN_MS = 15 * 60_000;
const MANUAL_SCAN_MS = 60_000;
const PRICE_CACHE_MS = 5 * 60_000;
const NO_NEWS = { status: "unavailable", source: SOURCES.google, items: [] };

async function inBatches(items, load) {
  const rows = [];
  for (let index = 0; index < items.length; index += 6) {
    rows.push(...await Promise.all(items.slice(index, index + 6).map(load)));
  }
  return new Map(rows);
}

function evaluate(snapshot, asset) {
  const series = snapshot.series.get(asset.symbol);
  const reference = bySymbol.get(asset.benchmark) ?? asset;
  const benchmark = snapshot.series.get(reference.symbol);
  const news = snapshot.news.get(asset.symbol) ?? NO_NEWS;
  const risk = headlineRisk([...news.items, ...snapshot.globalNews.items], asset);
  const signal = signalFor(series, benchmark, reference.name, news, risk);
  return { asset, signal, series, benchmark, news, risk };
}

function quote(series, instrument) {
  const latest = series.candles.at(-1);
  const previous = series.candles.at(-2);
  return {
    ...assetInfo(instrument),
    close: latest?.close ?? null, asOf: latest?.date ?? null,
    change: previous ? (latest.close / previous.close - 1) * 100 : null,
    status: series.status, source: series.source ?? null, issue: series.issue,
    sparkline: series.candles.slice(-20).map((bar) => bar.close),
  };
}

function overview(snapshot, mode, growwConfigured) {
  const rows = assets.map((asset) => {
    const { series, signal } = evaluate(snapshot, asset);
    return { ...quote(series, asset), action: signal.action };
  });
  return {
    mode, scannedAt: snapshot.scannedAt, refreshMinutes: SCAN_MS / 60_000,
    rows, benchmarks: benchmarks.map((instrument) => quote(snapshot.series.get(instrument.symbol), instrument)),
    globalNews: snapshot.globalNews, growwConfigured,
    readyCount: rows.filter((row) => row.status === "ready").length,
    buyCount: rows.filter((row) => row.action === "BUY").length,
    sellCount: rows.filter((row) => row.action === "SELL").length,
  };
}

export function createMarket({ path, growwToken, fetcher = fetch, clock = Date.now }) {
  const loadPrice = createPriceLoader({ growwToken, fetcher });
  const loadNews = createNewsLoader(fetcher);
  const prices = new Map();
  const pendingPrices = new Map();
  let store, marketSnapshot, demoSnapshot, inFlight, lastStarted = -Infinity, closed = false;
  const book = () => store ??= openPaperStore(path);
  const demo = () => demoSnapshot ??= makeDemo();

  function readPrice(instrument, now, refresh = false) {
    const key = instrument.symbol;
    const running = pendingPrices.get(key);
    if (running) return running;
    const cached = prices.get(key);
    if (!refresh && cached && now - cached.at < (cached.feed.status === "ready" ? PRICE_CACHE_MS : MANUAL_SCAN_MS)) {
      return Promise.resolve(cached.feed);
    }
    const request = loadPrice(instrument, now).then((result) => {
      const feed = { ...result, studies: indicators(result.candles) };
      prices.set(key, { at: now, feed });
      return feed;
    }).finally(() => pendingPrices.delete(key));
    pendingPrices.set(key, request);
    return request;
  }

  function dailyPrices(asset, now) {
    const reference = bySymbol.get(asset.benchmark) ?? asset;
    return Promise.all([readPrice(asset, now), readPrice(reference, now)]);
  }

  async function detailSnapshot(asset, now, withNews) {
    const [[series, benchmark], news, globalNews] = await Promise.all([
      dailyPrices(asset, now), withNews ? loadNews(asset, now) : NO_NEWS, withNews ? loadNews(null, now) : NO_NEWS,
    ]);
    return {
      series: new Map([[asset.benchmark ?? asset.symbol, benchmark], [asset.symbol, series]]),
      news: new Map([[asset.symbol, news]]), globalNews,
      scannedAt: series.fetchedAt ?? new Date(now).toISOString(),
    };
  }

  async function runScan(now) {
    const globalPromise = loadNews(null, now);
    const series = await inBatches(instruments, async (instrument) => [instrument.symbol, await readPrice(instrument, now, true)]);
    const news = await inBatches(assets.filter((asset) => series.get(asset.symbol).status === "ready"), async (asset) => [
      asset.symbol, await loadNews(asset, now),
    ]);
    const snapshot = { series, news, globalNews: await globalPromise, scannedAt: new Date(clock()).toISOString() };
    marketSnapshot = snapshot;
    if (!closed && path) {
      const entries = assets.map((asset) => evaluate(snapshot, asset));
      if (store || entries.some(({ series }) => series.status === "ready")) {
        book().update((state) => advancePaper(state, entries, clock()));
      }
    }
    return snapshot;
  }

  function scan() {
    if (inFlight) return inFlight;
    const now = clock();
    if (marketSnapshot && now - lastStarted < MANUAL_SCAN_MS) return Promise.resolve(marketSnapshot);
    lastStarted = now;
    inFlight = runScan(now).finally(() => { inFlight = null; });
    return inFlight;
  }

  async function snapshotFor(mode) {
    return mode === "demo" ? demo() : marketSnapshot ?? await scan();
  }

  return {
    scan,
    async overview(mode, refresh = false) {
      const snapshot = refresh ? await scan() : await snapshotFor(mode);
      return overview(snapshot, mode, Boolean(growwToken));
    },
    async analysis(symbol, mode) {
      const asset = listedBySymbol.get(symbol);
      if (!asset || (mode === "demo" && !assets.includes(asset))) return null;
      const snapshot = mode === "demo" ? demo() : await detailSnapshot(asset, clock(), true);
      const { series, signal, benchmark, news, risk } = evaluate(snapshot, asset);
      const paper = path && assets.includes(asset) ? paperView(mode === "demo" ? demo().paper : book().read()) : null;
      const queued = paper?.pending.find((order) => order.symbol === symbol);
      const held = paper?.positions.some((position) => position.symbol === symbol);
      const earliestOpen = paper && signal.asOf && ((signal.action === "BUY" && !held) || (signal.action === "SELL" && held))
        ? nextEligibleOpen(asset, signal.asOf, queued?.queuedAt ?? (mode === "demo" ? Date.parse(snapshot.scannedAt) : clock()))
        : null;
      return {
        mode, asset: assetInfo(asset), quote: quote(series, asset), signal, news, riskHeadline: risk ?? null,
        fetchedAt: series.fetchedAt ?? null, scannedAt: snapshot.scannedAt, earliestOpen,
        candles: series.candles.slice(-400).map((candle, index, bars) => {
          const study = series.studies[series.candles.length - bars.length + index];
          return { ...candle, ema20: study.ema20, ema50: study.ema50 };
        }),
        backtest: paper ? backtest(series, benchmark, asset, STARTING_CASH[asset.currency]) : null,
        paperSize: paper && !held ? paperSize(paper, asset, signal.plan) : null,
      };
    },
    async agentContext(asset, { news = true } = {}) {
      const snapshot = await detailSnapshot(asset, clock(), news);
      const { signal, series, benchmark, news: headlines, risk } = evaluate(snapshot, asset);
      return {
        asset: assetInfo(asset), signal, quote: quote(series, asset),
        benchmark: quote(benchmark, bySymbol.get(asset.benchmark) ?? asset), news: headlines, globalNews: snapshot.globalNews, risk: risk ?? null,
      };
    },
    async passesBuyFilter(asset) {
      const [series, benchmark] = await dailyPrices(asset, clock());
      if (series.status !== "ready" || benchmark.status !== "ready") return false;
      const candle = series.candles.at(-1);
      return technicalAction(candle, series.studies.at(-1), benchmarkTrend(benchmark, candle)) === "BUY";
    },
    async quote(asset) {
      return quote(await readPrice(asset, clock()), asset);
    },
    paper(mode) {
      return { mode, ...paperView(mode === "demo" ? demo().paper : book().read()) };
    },
    configurePaper(enabled) {
      const state = book().update((current) => {
        setEntries(current, enabled);
        if (enabled && marketSnapshot && clock() - Date.parse(marketSnapshot.scannedAt) < SCAN_MS) {
          const entries = assets.map((asset) => evaluate(marketSnapshot, asset));
          advancePaper(current, entries, clock());
        }
        return current;
      });
      return { mode: "market", ...paperView(state) };
    },
    close() {
      closed = true;
      store?.close();
    },
  };
}
