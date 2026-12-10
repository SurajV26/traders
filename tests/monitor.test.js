import assert from "node:assert/strict";
import { mkdtempSync, rmdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { assetInfo } from "../server/instruments.js";
import { createMonitor, WATCHED_ASSETS } from "../server/monitor.js";
import { openMonitorStore } from "../server/monitor-store.js";

const minute = 60_000;
const start = Date.parse("2026-12-10T11:00:00+05:30");
const interval = 5 * minute;
const activeBar = start + 29 * interval;
const context = (asset) => ({
  asset: assetInfo(asset), signal: { action: "BUY" }, quote: { status: "ready" },
  news: { status: "ready", items: [] }, globalNews: { status: "ready", items: [] }, risk: null,
});

test("the background scan reaches every eligible ticker and keeps one alert per setup", async () => {
  let now = activeBar + interval + 1500;
  const store = openMonitorStore(":memory:", () => now);
  const checked = new Set();
  const notifications = [];
  const selected = WATCHED_ASSETS.at(-1);
  const candles = Array.from({ length: 29 }, (_, index) => ({ openAt: start + index * interval,
    open: 100, high: 101, low: 99, close: 100, volume: 1000 }));
  candles.push({ openAt: activeBar, open: 101, high: 111, low: 100, close: 110, volume: 2000 });
  const scanner = createMonitor({
    store, clock: () => now, isOpen: () => true, notify: async (alert) => { notifications.push(alert); },
    market: { passesBuyFilter: async (asset) => { checked.add(asset.symbol); return asset === selected; }, agentContext: async (asset) => context(asset) },
    intraday: async () => ({ candles, status: "updating", asOf: now, checkedAt: now, isTrade: true, price: 110 }),
  });
  try {
    assert.ok(store.heartbeat("one-worker", now));
    assert.equal(store.heartbeat("two-workers", now), false);
    for (let index = 0; index < Math.ceil(WATCHED_ASSETS.length / 5) * 2; index++) await scanner.scanBuys();
    assert.equal(checked.size, WATCHED_ASSETS.length);
    assert.equal(store.summary().opportunities[0].asset.symbol, selected.symbol);
    assert.equal(store.summary().alerts.length, 1);
    await scanner.deliver();
    await scanner.deliver();
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].kind, "buy");
    now += 6 * minute;
    assert.equal(store.summary().opportunities.length, 0);
  } finally {
    store.close();
  }
});

test("saved buys can reach a sell level or review time after a restart with no chart open", async () => {
  const folder = mkdtempSync(join(tmpdir(), "axiom-monitor-"));
  const path = join(folder, "positions.sqlite");
  let now = start + 3 * interval;
  const plan = { entry: 100, stop: 95, target: 110, startedAt: start, reviewAt: start + 12 * interval };
  let store = openMonitorStore(path, () => now);
  const tracked = store.track("BTC-USD", plan);
  const delayed = store.track("AAPL", plan);
  store.track("ETH-USD", { ...plan, reviewAt: start + interval });
  store.close();
  store = openMonitorStore(path, () => now);
  const delivered = [];
  let fail = true;
  const scanner = createMonitor({
    store, clock: () => now, isOpen: () => true,
    notify: async (alert) => { if (fail) throw new Error("Transient notification failure"); delivered.push(alert); },
    market: { agentContext: async (asset) => context(asset) },
    intraday: async (asset) => ({ status: asset.symbol === "AAPL" ? "delayed" : "updating", price: 100,
      asOf: now, checkedAt: now, isTrade: true, candles: [{ openAt: start + interval, open: 100, high: 112, low: 99, close: 100, volume: 1000 }] }),
  });
  try {
    await scanner.checkPositions();
    await scanner.checkPositions();
    const { alerts, positions } = store.summary();
    assert.equal(alerts.length, 2);
    assert.equal(positions.find(({ id }) => id === tracked.id).exit.kind, "target");
    assert.equal(positions.find(({ id }) => id === delayed.id).exit, null);
    assert.equal(positions.find(({ symbol }) => symbol === "ETH-USD").exit.kind, "time");
    await scanner.deliver();
    assert.equal(store.summary().desktopAlerts, "unavailable");
    now += minute;
    fail = false;
    await scanner.deliver();
    await scanner.deliver();
    assert.deepEqual(delivered.map((alert) => alert.kind).sort(), ["review", "sell"]);
    store.stop(tracked.id);
    assert.equal(store.track("BTC-USD", plan), null);
  } finally {
    store.close();
    for (const file of [path, `${path}-wal`, `${path}-shm`]) rmSync(file, { force: true });
    rmdirSync(folder);
  }
});
