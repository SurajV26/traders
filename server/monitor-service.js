import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import process from "node:process";
import { createIntraday } from "./intraday.js";
import { createMarket } from "./market.js";
import { createMonitor, WATCHED_ASSETS } from "./monitor.js";
import { openMonitorStore } from "./monitor-store.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const run = promisify(execFile);

async function notify(alert = {}) {
  if (process.platform !== "win32") throw new Error("Windows desktop notifications are unavailable.");
  const tag = createHash("sha256").update(alert.id ?? "probe").digest("hex").slice(0, 16);
  const payload = Buffer.from(JSON.stringify({ Title: alert.title, Message: alert.message, Symbol: alert.symbol,
    Expires: alert.expires, Tag: tag, Probe: !alert.id })).toString("base64");
  const powershell = resolve(process.env.WINDIR ?? "C:/Windows", "System32/WindowsPowerShell/v1.0/powershell.exe");
  await run(powershell, ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-File",
    resolve(root, "scripts/market-notification.ps1"), "-Payload", payload], { windowsHide: true, timeout: 12_000 });
}

async function main() {
  for (const name of [".env.production.local", ".env.production", ".env.local", ".env"]) {
    const path = resolve(root, name);
    if (existsSync(path)) process.loadEnvFile(path);
  }
  const store = openMonitorStore(resolve(root, process.env.AXIOM_DATA_DIR ?? ".axiom", "monitor.sqlite"));
  const owner = randomUUID();
  if (!store.heartbeat(owner, Date.now())) {
    store.close();
    console.log("Axiom Market Desk monitor is already running.");
    return;
  }

  const growwToken = process.env.GROWW_ACCESS_TOKEN?.trim();
  const market = createMarket({ growwToken });
  const intraday = createIntraday({ growwToken });
  const monitor = createMonitor({ store, market, intraday, notify });
  const timers = new Map();
  const running = new Set();
  let stopping = false;

  function loop(task, every) {
    const cycle = () => {
      if (stopping) return;
      const job = Promise.resolve().then(task).catch(() => console.warn("A background market check will retry."));
      running.add(job);
      job.finally(() => {
        running.delete(job);
        if (!stopping) timers.set(task, setTimeout(cycle, every));
      });
    };
    cycle();
  }

  async function stop() {
    if (stopping) return;
    stopping = true;
    for (const timer of timers.values()) clearTimeout(timer);
    await Promise.allSettled(running);
    store.release(owner);
    store.close();
    market.close();
  }

  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  console.log(`Axiom Market Desk monitor started for ${WATCHED_ASSETS.length} tickers.`);
  const desktopAlerts = await notify().then(() => "ready", () => "unavailable");
  if (stopping) return;
  store.setStatus("desktopAlerts", desktopAlerts);
  loop(() => { if (!store.heartbeat(owner, Date.now())) void stop(); }, 15_000);
  loop(monitor.checkPositions, 12_000);
  loop(monitor.scanBuys, 10_000);
  loop(monitor.deliver, 3_000);
}

main().catch((error) => {
  console.error("Axiom Market Desk monitor could not start.", error.message);
  process.exitCode = 1;
});
