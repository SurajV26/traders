import { assetInfo, directory, listedBySymbol } from "./instruments.js";
import { localTime, session, weekday } from "./calendar.js";
import { tradeSetup } from "./agent.js";
import { observedExit } from "../shared/trade-plan.js";

const MINUTE = 60_000;
const BAR = 5 * MINUTE;
const BATCH_SIZE = 5;
export const WATCHED_ASSETS = directory.filter((asset) => !asset.chartOnly);

function regularHours(asset, now) {
  if (asset.continuous) return true;
  const { date } = localTime(now, asset.zone);
  const { openAt, closeAt } = session(asset, date);
  return weekday(date) && now >= openAt && now < closeAt;
}

function priceText(price, currency) {
  return `${price.toLocaleString("en-IN", { maximumFractionDigits: price < 1 ? 6 : 2 })} ${currency}`;
}

function crossedLevel(plan, feed) {
  if (feed.status !== "updating") return null;
  const lastClosed = Math.min(plan.reviewAt, feed.checkedAt, feed.isTrade ? feed.asOf : Infinity);
  for (const bar of feed.candles) {
    const at = bar.openAt + BAR;
    if (bar.openAt < plan.startedAt || at > lastClosed) continue;
    if (bar.low <= plan.stop && bar.high >= plan.target) return { kind: "both", at };
    if (bar.low <= plan.stop) return { kind: "stop", at, price: plan.stop };
    if (bar.high >= plan.target) return { kind: "target", at, price: plan.target };
  }
  return null;
}

function exitAlert(asset, position, exit, now) {
  const { ticker, currency, symbol } = asset;
  const review = exit.kind === "time" || exit.kind === "both";
  const reasons = {
    time: "Your planned hold time is up. Check your position now.",
    both: "Both sell levels were reached in one 5-minute bar. Check your broker and the current price.",
    stop: `The price reached your loss limit near ${priceText(position.stop, currency)}. Check whether to sell.`,
    target: `The price reached your profit level near ${priceText(position.target, currency)}. Check whether to sell.`,
    signal: "A new sell signal appeared after you started tracking this buy. Check whether to sell.",
  };
  return {
    id: `position:${position.id}`, symbol, kind: review ? "review" : "sell",
    title: `${ticker} · ${review ? "Review your buy" : "SELL alert"}`,
    message: reasons[exit.kind], at: now, expires: now + 24 * 60 * MINUTE,
  };
}

export function createMonitor({ store, market, intraday, notify, clock = Date.now, watched = WATCHED_ASSETS, isOpen = regularHours }) {
  let offset = 0;

  async function scanBuy(asset, held) {
    const now = clock();
    if (held.has(asset.symbol) || !isOpen(asset, now) || !await market.passesBuyFilter(asset)) {
      store.updateOpportunity(asset.symbol, null);
      return;
    }
    const feed = await intraday(asset);
    if (feed.status !== "updating") { store.updateOpportunity(asset.symbol, null); return; }
    const setup = tradeSetup(await market.agentContext(asset), feed);
    const checkedAt = clock();
    const expiresAt = Math.min(setup.closeAt + BAR, setup.plan?.reviewAt ?? 0);
    if (setup.action !== "BUY" || expiresAt <= checkedAt) { store.updateOpportunity(asset.symbol, null); return; }
    const candidate = { asset: assetInfo(asset), setup, checkedAt, expiresAt };
    store.updateOpportunity(asset.symbol, candidate, {
      id: `buy:${asset.symbol}:${setup.closeAt}`, symbol: asset.symbol, kind: "buy",
      title: `${asset.ticker} · BUY setup`, at: checkedAt, expires: expiresAt,
      message: `Buy near ${priceText(setup.plan.entry, asset.currency)}. Open the trade plan to see the sell levels and review time.`,
    });
  }

  async function scanBuys() {
    const held = new Set(store.openPositions().map(({ symbol }) => symbol));
    const batch = watched.slice(offset, offset + BATCH_SIZE);
    const results = await Promise.allSettled(batch.map((asset) => scanBuy(asset, held)));
    offset = offset + batch.length >= watched.length ? 0 : offset + batch.length;
    store.setStatus("lastScan", { at: clock(), checked: batch.length, failed: results.filter((item) => item.status === "rejected").length });
  }

  async function checkPosition(position) {
    const asset = listedBySymbol.get(position.symbol);
    if (!asset) return;
    const now = clock();
    let exit = observedExit(position, { checkedAt: now });
    if (!exit && isOpen(asset, now)) {
      const feed = await intraday(asset);
      const observation = { price: feed.price, asOf: feed.asOf, checkedAt: clock(), feedStatus: feed.status };
      exit = crossedLevel(position, feed) ?? observedExit(position, observation);
      if (!exit && feed.status === "updating") {
        const setup = tradeSetup(await market.agentContext(asset, { news: false }), feed);
        exit = observedExit(position, { ...observation, checkedAt: clock(), setup });
      }
    }
    if (exit) store.recordExit(position.id, exit, exitAlert(asset, position, exit, clock()));
  }

  async function checkPositions() {
    const positions = store.openPositions();
    const now = clock();
    const due = positions.filter((plan) => plan.reviewAt <= now);
    const watching = positions.filter((plan) => plan.reviewAt > now);
    await Promise.allSettled(due.map(checkPosition));
    for (let index = 0; index < watching.length; index += BATCH_SIZE) {
      await Promise.allSettled(watching.slice(index, index + BATCH_SIZE).map(checkPosition));
    }
    store.setStatus("lastPositionCheck", clock());
  }

  async function deliver() {
    for (const alert of store.pendingAlerts(clock())) {
      try {
        await notify(alert);
        store.markDelivered(alert.id, clock());
        store.setStatus("desktopAlerts", "ready");
      } catch {
        store.deferAlert(alert.id, clock());
        store.setStatus("desktopAlerts", "unavailable");
      }
    }
  }

  return { scanBuys, checkPositions, deliver };
}
