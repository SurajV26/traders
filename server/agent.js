import { assets, assetInfo, directory } from "./instruments.js";
import { reviewDeadline } from "../shared/trade-plan.js";
import { indicators } from "./strategy.js";

const CANDLE_MS = 5 * 60_000;
const BRIEF_MS = 2 * 60_000;
const deskTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
});
const priceText = (price, currency) => Number.isFinite(price)
  ? [price.toLocaleString("en-IN", { maximumFractionDigits: Math.abs(price) < 1 ? 6 : 4 }), currency].filter(Boolean).join(" ") : "unavailable";
const timeText = (value) => value ? `${deskTime.format(new Date(value))} IST` : "time unavailable";

export function tradeSetup(context, feed) {
  const end = feed.isTrade ? Math.min(feed.asOf, feed.checkedAt) : feed.checkedAt;
  const candles = feed.candles.filter((bar) => bar.openAt + CANDLE_MS <= end);
  const bar = candles.at(-1);
  const previous = candles.slice(-21, -1);
  const levels = previous.length === 20 ? {
    support: Math.min(...previous.map(({ low }) => low)),
    resistance: Math.max(...previous.map(({ high }) => high)),
  } : null;
  const study = levels ? indicators(candles).at(-1) : null;
  const trend = study?.ema20 && bar.close !== study.ema20 ? (bar.close > study.ema20 ? "up" : "down") : "mixed";
  const base = { action: "WAIT", levels, trend, plan: null, closeAt: bar ? bar.openAt + CANDLE_MS : null };
  const wait = (reason, next) => ({ ...base, reason, next });
  if (context.asset?.chartOnly) return wait("This chart is for watching prices.", "Pick a stock, ETF or coin to see a trade plan.");
  if (feed.status === "closed") return wait("The market is closed.", "Check again after the market opens and a 5-minute price bar ends.");
  if (feed.status !== "updating") return wait("A fresh price is not available yet.", "Check again when new prices come in.");
  if (!levels || !study?.ema20) return wait("There is too little 5-minute price history.", "Wait for more price bars.");
  if (context.quote.status !== "ready") return wait("The latest daily closing price is missing.", "Check again when the daily price is up to date.");
  const currency = context.asset?.currency;
  if (bar.close < levels.support || (context.signal.action === "SELL" && trend === "down")) {
    return { ...base, action: "SELL", reason: bar.close < levels.support
      ? `The 5-minute price closed below the recent low of ${priceText(levels.support, currency)}.`
      : "The daily trend is weak and the 5-minute price is falling.", next: "If you already own it, review whether to sell." };
  }
  if (context.risk) return wait("A recent news story raised a risk flag.", "Read the linked story before making a new trade.");
  if (context.news.status !== "ready") return wait("Recent news could not be checked.", "Wait for the news feed to come back.");
  if (context.signal.action === "BUY" && bar.close > levels.resistance && trend === "up" && study.volumeRatio >= 1
    && study.atr > 0 && bar.close > 2 * study.atr) {
    const reviewAt = reviewDeadline(base.closeAt, feed.sessionCloseAt);
    if (reviewAt <= feed.checkedAt) return wait("The time for this buy plan has passed.", "Wait for another fresh setup.");
    const risk = 2 * study.atr;
    const stop = bar.close - risk;
    const target = bar.close + 2 * risk;
    if (Number.isFinite(feed.price) && (feed.price <= stop || feed.price >= target)) {
      return wait("The latest price has already reached a sell level for this plan.", "Wait for a new buy setup.");
    }
    return { ...base, action: "BUY", reason: "The daily trend is up. The 5-minute price closed above its recent high with enough trading volume.",
      next: "Check the current price against the buy price below.",
      plan: { entry: bar.close, stop, target, reviewAt } };
  }
  return context.signal.action !== "BUY"
    ? wait("The daily price and volume checks do not support a buy yet.", "Wait for the buy checks to pass.")
    : wait("The daily trend is up, but the 5-minute buy check has not passed.",
      `Watch for a 5-minute close above ${priceText(levels.resistance, currency)} with enough trading volume.`);
}

function evidence(context, feed, setup) {
  const { asset, benchmark, news, globalNews } = context;
  const symbol = asset.ticker;
  const format = (value) => priceText(value, asset.currency);
  const headlines = [...news.items.slice(0, 2), ...globalNews.items.slice(0, 2)];
  return {
    signal: `${symbol} · ${setup.action}. ${setup.reason} ${setup.next}`,
    levels: setup.plan
      ? `Buy price ${format(setup.plan.entry)}. Limit losses near ${format(setup.plan.stop)}. Take profit near ${format(setup.plan.target)}. Review by ${timeText(setup.plan.reviewAt)} or earlier if a price level is reached or a new sell signal appears.`
      : setup.levels ? `The recent low is ${format(setup.levels.support)}. The recent high is ${format(setup.levels.resistance)}.`
        : "More 5-minute prices are needed to find the recent high and low.",
    price: `${symbol} last price ${format(feed.price)} · ${timeText(feed.asOf)} · ${feed.source?.name ?? "price feed unavailable"}.`,
    trend: `The daily check says ${context.signal.action}. The 5-minute trend is ${setup.trend}.`,
    global: `${benchmark.name} last daily close ${priceText(benchmark.close, benchmark.currency)}${benchmark.asOf ? ` (${benchmark.asOf})` : ""}. ${Number.isFinite(benchmark.change) ? `Change ${benchmark.change.toFixed(2)}%.` : ""}`,
    news: headlines.length ? `Recent headlines · ${headlines.map((article) => `${article.title} (${article.outlet})`).join(" · ")}`
      : "No recent stories are available from the news feed.",
  };
}

function requestedChart(question, selected) {
  const words = question.toLowerCase().split(/[^a-z0-9-]+/);
  const text = words.join(" ");
  const padded = ` ${text} `;
  const tickerWords = new Set((question.toUpperCase().match(/[A-Z0-9^][A-Z0-9.^=/&-]*/g) ?? []).map((word) => word.replace(/\.+$/, "")));
  const exact = directory.filter(({ symbol }) => tickerWords.has(symbol));
  const named = directory.filter(({ ticker, name, aliases }) => [ticker, name, ...aliases].some((alias) => {
    const key = alias.toLowerCase().replace(/[^a-z0-9-]+/g, " ");
    return padded.includes(` ${key} `);
  }));
  const candidates = exact.length ? exact : named;
  const venue = ["NSE", "BSE"].find((exchange) => tickerWords.has(exchange));
  const relevant = venue ? candidates.filter((asset) => asset.exchange === venue) : candidates;
  const oneTicker = relevant.length > 1 && relevant.every((asset) => asset.ticker === relevant[0].ticker);
  const asset = relevant.length === 1 ? relevant[0]
    : oneTicker ? relevant.find((item) => item.symbol === selected.symbol) ?? relevant[0] : selected;
  const command = /\b(show|open|dikha|dikhao|khol|kholo|switch|chart|graph)\b/.test(text);
  const view = command && /\b(daily|1d)\b/.test(text) ? "daily"
    : command && /\b(live|intraday|5m)\b/.test(text) ? "live" : null;
  return {
    asset, action: asset.symbol !== selected.symbol || view ? { symbol: asset.symbol, view } : null,
  };
}

function fallbackFacts(question) {
  if (/news|headlines?|khabar|khbar|samachar/i.test(question)) return ["news", "signal"];
  if (/global|benchmark|index/i.test(question)) return ["global", "signal"];
  if (/price|ltp|rate|bhaav/i.test(question)) return ["price", "signal"];
  return ["signal", "levels"];
}

export function createAgent({ market, intraday, model, clock = Date.now }) {
  const briefs = new Map();
  let summarizing = false;

  async function read(asset) {
    const [context, feed] = await Promise.all([market.agentContext(asset), intraday(asset)]);
    const setup = tradeSetup(context, feed);
    const facts = evidence(context, feed, setup);
    return { context, feed, setup, facts };
  }

  async function snapshot(asset) {
    const { context, feed, setup, facts } = await read(asset);
    const key = `${setup.action}/${setup.reason}`;
    const previous = briefs.get(asset.symbol);
    const now = clock();
    const state = model.status();
    if (state.state !== "unavailable" && !summarizing && (!previous || previous.key !== key || now - previous.at >= BRIEF_MS)) {
      summarizing = true;
      briefs.set(asset.symbol, { key, at: now, ids: previous?.key === key ? previous.ids : null });
      model.choose("Give a quick market update. Pick the reason and the most useful related fact.", facts, 2)
        .then((ids) => { if (ids) briefs.set(asset.symbol, { key, at: now, ids }); })
        .catch(() => {})
        .finally(() => { summarizing = false; });
    }
    const ids = previous?.key === key ? previous.ids : null;
    return {
      asset: context.asset, setup, asOf: feed.asOf, feedStatus: feed.status, priceSource: feed.source,
      price: feed.price, checkedAt: feed.checkedAt, sessionCloseAt: feed.sessionCloseAt,
      dailyAction: context.signal.action, benchmark: context.benchmark,
      model: model.status(), summary: ids?.filter((id) => id !== "signal").map((id) => facts[id]).join(" ") || "",
      news: context.news.items.slice(0, 3), globalNews: context.globalNews.items.slice(0, 3), risk: context.risk,
    };
  }

  async function ask(selected, question) {
    const { asset, action } = requestedChart(question, selected);
    const { context, feed, facts } = await read(asset);
    const match = fallbackFacts(question);
    const preferred = model.choose(question, facts, 2, true);
    const ids = await preferred.catch(() => null);
    const asksForPlan = /\b(buy|sell|hold|exit|stop|target|profit|signal|plan)\b/i.test(question);
    const used = asksForPlan ? [...new Set(["signal", "levels", ...(ids ?? [])])].slice(0, 3) : ids?.length ? ids : match;
    const includesNews = used.includes("news");
    const prefix = action ? `Opened ${asset.ticker}${action.view ? ` · ${action.view === "live" ? "Live" : "Daily"}` : ""}. ` : "";
    return {
      symbol: asset.symbol, action, asOf: feed.asOf, model: ids?.length ? model.status().name : "Market data",
      answer: prefix + used.map((id) => facts[id]).join("\n\n"),
      sources: includesNews ? [...context.news.items.slice(0, 2), ...context.globalNews.items.slice(0, 2)]
        : [feed.source, context.quote.source].filter(Boolean),
    };
  }

  return { snapshot, ask };
}

export function createHeatmap({ market, intraday, clock = Date.now }) {
  return async (selected = assets) => {
    const rows = await Promise.all(selected.map(async (asset) => {
      const feed = await intraday(asset);
      if (Number.isFinite(feed.price)) return { ...assetInfo(asset), price: feed.price, change: feed.change, status: feed.status, asOf: feed.asOf };
      const daily = await market.quote(asset);
      return { ...assetInfo(asset), price: daily.close, change: daily.change, status: daily.status === "ready" ? "daily" : daily.status, asOf: daily.asOf };
    }));
    return { at: clock(), rows };
  };
}
