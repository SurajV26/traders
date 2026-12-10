import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

const MINUTE = 60_000;
const json = JSON.stringify;
const parse = JSON.parse;

function readPosition(row) {
  return { ...parse(row.plan), id: row.id, symbol: row.symbol, exit: row.exit ? parse(row.exit) : null };
}

export function openMonitorStore(path, clock = Date.now) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 3500;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS positions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, symbol TEXT NOT NULL, started INTEGER NOT NULL,
      plan TEXT NOT NULL, exit TEXT, stopped INTEGER, UNIQUE (symbol, started)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_tracked_buy ON positions(symbol) WHERE stopped IS NULL;
    CREATE TABLE IF NOT EXISTS opportunities (symbol TEXT PRIMARY KEY, data TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY, symbol TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, message TEXT NOT NULL,
      at INTEGER NOT NULL, expires INTEGER NOT NULL, sent INTEGER, retry INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS alerts_history ON alerts(at DESC);
    CREATE TABLE IF NOT EXISTS monitor_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS worker (id INTEGER PRIMARY KEY CHECK (id = 1), owner TEXT NOT NULL, seen INTEGER NOT NULL);
  `);
  const savePlan = db.prepare("INSERT OR IGNORE INTO positions(symbol, started, plan, exit) VALUES (?, ?, ?, ?)");
  const bySymbol = db.prepare("SELECT * FROM positions WHERE symbol = ? AND stopped IS NULL");
  const stopPlan = db.prepare("UPDATE positions SET stopped = ? WHERE id = ? AND stopped IS NULL");
  const active = db.prepare("SELECT * FROM positions WHERE stopped IS NULL ORDER BY id DESC");
  const open = db.prepare("SELECT * FROM positions WHERE stopped IS NULL AND exit IS NULL ORDER BY id");
  const finish = db.prepare("UPDATE positions SET exit = ? WHERE id = ? AND stopped IS NULL AND exit IS NULL");
  const saveOpportunity = db.prepare(`INSERT INTO opportunities VALUES (?, ?, ?)
    ON CONFLICT(symbol) DO UPDATE SET data = excluded.data, expires = excluded.expires`);
  const removeOpportunity = db.prepare("DELETE FROM opportunities WHERE symbol = ?");
  const opportunities = db.prepare("SELECT data FROM opportunities WHERE expires > ? ORDER BY expires DESC");
  const insertAlert = db.prepare("INSERT OR IGNORE INTO alerts(id, symbol, kind, title, message, at, expires) VALUES (?, ?, ?, ?, ?, ?, ?)");
  const history = db.prepare("SELECT id, symbol, kind, title, message, at FROM alerts ORDER BY at DESC, rowid DESC LIMIT 30");
  const latestBuy = db.prepare("SELECT at FROM alerts WHERE symbol = ? AND kind = 'buy' AND at >= ? LIMIT 1");
  const pending = db.prepare("SELECT id, symbol, kind, title, message, expires FROM alerts WHERE sent IS NULL AND expires > ? AND retry <= ? ORDER BY kind = 'buy', at LIMIT 6");
  const setSent = db.prepare("UPDATE alerts SET sent = ? WHERE id = ?");
  const setRetry = db.prepare("UPDATE alerts SET retry = ? WHERE id = ?");
  const cancelExit = db.prepare("UPDATE alerts SET expires = ? WHERE id = ? AND sent IS NULL");
  const cancelBuy = db.prepare("UPDATE alerts SET expires = ? WHERE symbol = ? AND kind = 'buy' AND sent IS NULL");
  const saveState = db.prepare("INSERT INTO monitor_state VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
  const getState = db.prepare("SELECT value FROM monitor_state WHERE key = ?");
  const worker = db.prepare("SELECT seen FROM worker WHERE id = 1");
  const lease = db.prepare(`INSERT INTO worker VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET owner = excluded.owner, seen = excluded.seen WHERE owner = excluded.owner OR seen < ?`);
  const release = db.prepare("DELETE FROM worker WHERE owner = ?");

  function transaction(run) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = run();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function record(alert) {
    insertAlert.run(alert.id, alert.symbol, alert.kind, alert.title, alert.message, alert.at, alert.expires);
  }

  return {
    track(symbol, plan) {
      savePlan.run(symbol, plan.startedAt, json(plan), plan.exit ? json(plan.exit) : null);
      const row = bySymbol.get(symbol);
      return row ? readPosition(row) : null;
    },
    stop(id) {
      const now = clock();
      transaction(() => {
        if (stopPlan.run(now, id).changes) cancelExit.run(now, `position:${id}`);
      });
    },
    openPositions() { return open.all().map(readPosition); },
    recordExit(id, exit, alert) {
      return transaction(() => {
        if (!finish.run(json(exit), id).changes) return false;
        record(alert);
        return true;
      });
    },
    updateOpportunity(symbol, candidate, alert) {
      transaction(() => {
        if (!candidate) { removeOpportunity.run(symbol); cancelBuy.run(clock(), symbol); return; }
        saveOpportunity.run(symbol, json(candidate), candidate.expiresAt);
        if (!latestBuy.get(symbol, alert.at - 30 * MINUTE)) record(alert);
      });
    },
    pendingAlerts(now) { return pending.all(now, now); },
    markDelivered(id, now) { setSent.run(now, id); },
    deferAlert(id, now) { setRetry.run(now + MINUTE, id); },
    setStatus(key, value) { saveState.run(key, json(value)); },
    heartbeat(owner, now) { return Boolean(lease.run(owner, now, now - MINUTE).changes); },
    release(owner) { release.run(owner); },
    summary() {
      const status = (key) => parse(getState.get(key)?.value ?? "null");
      const now = clock();
      const workerAt = worker.get()?.seen ?? null;
      return {
        online: workerAt !== null && now - workerAt < MINUTE, workerAt,
        lastScan: status("lastScan"), lastPositionCheck: status("lastPositionCheck"), desktopAlerts: status("desktopAlerts"),
        opportunities: opportunities.all(now).map(({ data }) => parse(data)),
        positions: active.all().map(readPosition), alerts: history.all(),
      };
    },
    close: () => db.close(),
  };
}
