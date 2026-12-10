import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DAY, nextEligibleOpen } from "./calendar.js";
import { buyAt, priceExit, sellAt, sizeFor, RULES } from "./strategy.js";

export const STARTING_CASH = Object.freeze({ INR: 100_000, USD: 10_000 });

export function newBook() {
  return { enabled: true, cash: { ...STARTING_CASH }, positions: {}, pending: {}, marks: {}, fills: [], processed: {}, lastScan: null };
}

function fill(book, position, candle, side, price, reason, at) {
  const { symbol, currency, qty } = position;
  const sale = side === "SELL" ? sellAt(position, price) : null;
  if (sale) {
    book.cash[currency] += sale.proceeds;
    delete book.positions[symbol];
  } else {
    book.cash[currency] -= position.cost;
    book.positions[symbol] = position;
  }
  book.fills.push({ symbol, currency, qty, side, price: sale?.fill ?? position.entry, pnl: sale?.pnl ?? null, reason, date: candle.date, at });
}

function costEquity(book, currency) {
  return book.cash[currency] + Object.values(book.positions)
    .filter((position) => position.currency === currency)
    .reduce((sum, position) => sum + position.cost, 0);
}

function onOpen(book, asset, candle) {
  const { symbol, currency } = asset;
  const pending = book.pending[symbol];
  const old = book.positions[symbol];
  const executable = pending && pending.date < candle.date && pending.queuedAt <= candle.openAt;
  if (executable) delete book.pending[symbol];
  if (old) {
    const exit = priceExit(old, candle, true) ?? (executable && pending.action === "SELL"
      ? { price: candle.open, reason: "Signal exit" } : null);
    if (exit) fill(book, old, candle, "SELL", exit.price, exit.reason, candle.openAt);
  } else if (executable && pending.action === "BUY" && book.enabled && candle.openAt - pending.queuedAt <= 5 * DAY) {
    const position = buyAt(asset, pending.plan, candle, book.cash[currency], costEquity(book, currency));
    if (position) fill(book, position, candle, "BUY", position.entry, "Next eligible open", candle.openAt);
  }
}

function onClose(book, asset, candle) {
  const position = book.positions[asset.symbol];
  if (position) {
    const exit = priceExit(position, candle);
    if (exit) fill(book, position, candle, "SELL", exit.price, exit.reason, candle.closeAt);
  }
  book.processed[asset.symbol] = candle.date;
  book.marks[asset.symbol] = { price: candle.close, date: candle.date };
}

export function advancePaper(book, entries, now) {
  if (book.lastScan && now < Date.parse(book.lastScan)) return book;
  for (const { asset, signal } of entries) {
    const pending = book.pending[asset.symbol];
    if (pending?.action === "BUY" && signal.action !== "BUY"
      && now < nextEligibleOpen(asset, pending.date, pending.queuedAt)) {
      delete book.pending[asset.symbol];
    }
  }
  const ready = entries.filter(({ series }) => series.status === "ready");
  const events = ready.flatMap(({ asset, series }) => {
    const seen = book.processed[asset.symbol];
    const bars = seen ? series.candles.filter((bar) => bar.date > seen) : series.candles.slice(-1);
    return bars.flatMap((candle) => [
      { time: candle.openAt, open: true, asset, candle },
      { time: candle.closeAt, open: false, asset, candle },
    ]);
  }).sort((a, b) => a.time - b.time || Number(a.open) - Number(b.open) || a.asset.symbol.localeCompare(b.asset.symbol));
  for (const { open, asset, candle } of events) {
    if (open) onOpen(book, asset, candle);
    else onClose(book, asset, candle);
  }
  for (const { asset, signal, series } of entries) {
    const { symbol } = asset;
    const pending = book.pending[symbol];
    const held = book.positions[symbol];
    if (pending?.action === "BUY" && now - pending.queuedAt > 5 * DAY) delete book.pending[symbol];
    if (series.status !== "ready" || book.pending[symbol]) continue;
    const candle = series.candles.at(-1);
    if (book.processed[symbol] !== candle.date || now - candle.closeAt > 4 * DAY) continue;
    if ((signal.action === "BUY" && book.enabled && !held) || (signal.action === "SELL" && held)) {
      book.pending[symbol] = { symbol, action: signal.action, plan: signal.plan, date: signal.asOf, queuedAt: now };
    }
  }
  if (ready.length) book.lastScan = new Date(now).toISOString();
  return book;
}

export function setEntries(book, enabled) {
  book.enabled = enabled;
  if (!enabled) {
    for (const [symbol, pending] of Object.entries(book.pending)) {
      if (pending.action === "BUY") delete book.pending[symbol];
    }
  }
  return book;
}

export function paperView(book) {
  const positions = Object.values(book.positions).map((position) => {
    const mark = book.marks[position.symbol] ?? { price: position.entry, date: position.date };
    const value = sellAt(position, mark.price);
    return { ...position, mark, value: value.proceeds, pnl: value.pnl };
  });
  const wallets = Object.entries(STARTING_CASH).map(([currency, starting]) => {
    const cash = book.cash[currency];
    const held = positions.filter((position) => position.currency === currency);
    const equity = held.reduce((sum, position) => sum + position.value, cash);
    const settledEquity = costEquity(book, currency);
    return { currency, starting, cash, equity, pnl: equity - starting, settledEquity };
  });
  return {
    enabled: book.enabled, wallets, positions, pending: Object.values(book.pending),
    fills: book.fills.slice(-80).reverse(), lastScan: book.lastScan,
  };
}

export function paperSize(book, asset, plan) {
  if (!plan) return null;
  const wallet = book.wallets.find((item) => item.currency === asset.currency);
  if (!wallet) return null;
  const entry = plan.reference * (1 + RULES.slippage);
  const qty = sizeFor({ cash: wallet.cash, equity: wallet.settledEquity, entry, atr: plan.atr, fractional: asset.continuous });
  return { qty, cost: qty * entry * (1 + RULES.fee) };
}

export function openPaperStore(path) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 3500;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS paper_account (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL);
  `);
  db.prepare("INSERT OR IGNORE INTO paper_account VALUES (1, ?)").run(JSON.stringify(newBook()));
  const read = db.prepare("SELECT state FROM paper_account WHERE id = 1");
  const write = db.prepare("UPDATE paper_account SET state = ? WHERE id = 1");
  const get = () => JSON.parse(read.get().state);
  return {
    read: get,
    update(change) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const updated = change(get());
        write.run(JSON.stringify(updated));
        db.exec("COMMIT");
        return updated;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    close: () => db.close(),
  };
}
