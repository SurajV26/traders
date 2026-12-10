import assert from "node:assert/strict";
import { test } from "node:test";
import { createAgent, tradeSetup } from "../server/agent.js";
import { assetInfo, bySymbol } from "../server/instruments.js";
import { observedExit, reviewDeadline } from "../shared/trade-plan.js";

const reliance = bySymbol.get("RELIANCE.NS");
const start = Date.parse("2026-12-10T11:00:00+05:30");
const interval = 5 * 60_000;
const normal = Array.from({ length: 29 }, (_, index) => ({
  openAt: start + index * interval, open: 100, high: 101, low: 99, close: 100, volume: 1000,
}));
const spike = { openAt: start + normal.length * interval, open: 101, high: 111, low: 100, close: 110, volume: 2000 };
const earlier = {
  signal: { action: "BUY", reason: "Daily checks pass." },
  quote: { status: "ready", source: { name: "Sample" } },
  news: { status: "ready", items: [] }, globalNews: { status: "ready", items: [] },
  benchmark: { name: "Nifty 50", close: 25000, change: 0.5, currency: "INR", asOf: "2026-12-09" },
  risk: null,
};
const feed = {
  candles: [...normal, spike], status: "updating", asOf: spike.openAt + interval + 1,
  checkedAt: spike.openAt + interval + 2, isTrade: true, price: 110, source: { name: "Sample" },
};

test("agent waits for a completed breakout and current market data", () => {
  const forming = { ...feed, asOf: spike.openAt + 60_000 };
  assert.equal(tradeSetup(earlier, forming).action, "WAIT");
  const buy = tradeSetup(earlier, feed);
  assert.equal(buy.action, "BUY");
  assert.ok(buy.plan.stop < buy.plan.entry && buy.plan.target > buy.plan.entry);
  assert.equal(buy.plan.reviewAt, buy.closeAt + 12 * interval);
  const late = tradeSetup(earlier, { ...feed, sessionCloseAt: buy.closeAt + interval });
  assert.equal(late.action, "WAIT");
  assert.equal(tradeSetup(earlier, { ...feed, price: buy.plan.target }).action, "WAIT");
  assert.equal(tradeSetup({ ...earlier, asset: { chartOnly: true } }, feed).action, "WAIT");
  assert.equal(tradeSetup(earlier, { ...feed, status: "stale" }).action, "WAIT");
  assert.equal(tradeSetup({ ...earlier, risk: { title: "Company risk" } }, feed).action, "WAIT");
  const breakdown = { ...spike, low: 96, close: 97 };
  assert.equal(tradeSetup(earlier, { ...feed, candles: [...normal, breakdown] }).action, "SELL");
});

test("agent actions select only watchlist symbols and supported chart timeframes", async () => {
  const model = { status: () => ({ state: "ready", name: "Local model" }), choose: async () => ["signal", "levels"] };
  const market = { agentContext: async (asset) => ({ ...earlier, asset: assetInfo(asset) }) };
  const agent = createAgent({ market, intraday: async () => feed, model });
  const answer = await agent.ask(reliance, "Show BTC daily");
  assert.deepEqual(answer.action, { symbol: "BTC-USD", view: "daily" });
  assert.equal(answer.model, "Local model");
  assert.match(answer.answer, /BTC.*BUY/s);
  const bse = await agent.ask(reliance, "Show RELIANCE.BO daily.");
  assert.deepEqual(bse.action, { symbol: "RELIANCE.BO", view: "daily" });
  const gold = await agent.ask(reliance, "Show Gold live");
  assert.deepEqual(gold.action, { symbol: "GC=F", view: "live" });
  const sale = await agent.ask(reliance, "When should I sell?");
  assert.match(sale.answer, /Review by/);
  const unknown = await agent.ask(reliance, "Show random external ticker ZZZZ");
  assert.equal(unknown.action, null);
  assert.equal(unknown.symbol, "RELIANCE.NS");
});

test("only fresh observations can trigger an exit and checked deadlines stay bounded", () => {
  const startedAt = start;
  const close = startedAt + 3 * interval;
  const reviewAt = reviewDeadline(startedAt, close);
  assert.equal(reviewAt, close - interval);
  const tracked = { entry: 100, stop: 95, target: 110, startedAt, reviewAt };
  const asOf = startedAt + interval;
  const data = { price: 94, asOf, checkedAt: asOf, feedStatus: "updating" };
  assert.deepEqual(observedExit(tracked, data), { kind: "stop", at: asOf, price: 94 });
  assert.equal(observedExit(tracked, { ...data, feedStatus: "delayed" }), null);
  assert.equal(observedExit(tracked, { ...data, asOf: startedAt - 1 }), null);
  assert.equal(observedExit(tracked, { ...data, price: 105 }), null);
  assert.equal(observedExit(tracked, { ...data, price: 111 }).kind, "target");
  assert.equal(observedExit(tracked, { ...data, price: 105, setup: { action: "SELL", closeAt: asOf } }).kind, "signal");
  assert.deepEqual(observedExit(tracked, { ...data, feedStatus: "stale", checkedAt: reviewAt }), { kind: "time", at: reviewAt });
  assert.equal(observedExit({ ...tracked, exit: { kind: "stop" } }, { ...data, price: 111 }), null);
});
