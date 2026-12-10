import Icon from "./Icon.jsx";
import { money, tickerOf, timestamp } from "./format.js";

export default function ScannerPanel({ monitor, error, moveError, select }) {
  const positions = monitor?.positions ?? [];
  const trackedSymbols = new Set(positions.filter((plan) => !plan.exit).map((plan) => plan.symbol));
  const setups = (monitor?.opportunities ?? []).filter(({ asset }) => !trackedSymbols.has(asset.symbol));
  const alerts = monitor?.alerts ?? [];
  const running = monitor?.online && !error;
  return (
    <section id="market-scanner" className="panel scanner-panel" aria-labelledby="scanner-title">
      <header className="scanner-heading">
        <div><h2 id="scanner-title"><Icon name="bolt" size={17} /> Market scanner</h2>
          <p>{running ? `Checks ${monitor.tickerCount} stocks, ETFs and coins in batches.`
            : error ? "Checking the connection to the background scanner." : monitor ? "The background scanner is offline." : "Checking the scanner…"}</p></div>
        <span className={`status-chip ${running ? "paper-chip" : "closed-chip"}`}><i />{running ? "Running in background" : monitor ? "Offline" : "Checking"}</span>
      </header>
      {moveError && <p className="scanner-notice" role="status">{moveError}</p>}
      {monitor?.desktopAlerts === "unavailable" && <p className="scanner-notice" role="status">Windows could not show a desktop alert. Alerts are saved here.</p>}
      <div className="scanner-sections">
        {setups.length ? <details className="scanner-list" open>
          <summary>Buy setups <span>{setups.length}</span></summary>
          <ul>{setups.map(({ asset, setup }) => <li key={asset.symbol}>
            <button type="button" onClick={() => select(asset.symbol)}>
              <span><strong>{asset.name}</strong><small>{asset.ticker} · {asset.exchange}</small></span>
              <span className="up">Buy near {money(setup.plan.entry, asset.currency)}</span>
            </button>
          </li>)}</ul>
        </details> : <p className="scanner-empty">{running && monitor.lastScan ? "No fresh buy setup right now." : "Buy setups will appear here."}</p>}
        <details className="scanner-list" open={alerts.length > 0 || undefined}>
          <summary>Recent alerts <span>{alerts.length}</span></summary>
          {alerts.length ? <ul>{alerts.map((alert) => <li key={alert.id}>
            <button type="button" onClick={() => select(alert.symbol)}>
              <span><strong className={alert.kind === "sell" ? "down" : alert.kind === "buy" ? "up" : ""}>{alert.title}</strong><small>{alert.message}</small></span>
              <small>{timestamp(alert.at)}</small>
            </button>
          </li>)}</ul> : <p className="scanner-empty">No alerts yet.</p>}
        </details>
        {positions.length > 0 && <details className="scanner-list">
          <summary>Tracked buys <span>{positions.length}</span></summary>
          <ul>{positions.map((plan) => <li key={plan.id}>
            <button type="button" onClick={() => select(plan.symbol)}>
              <strong>{tickerOf(plan.symbol)}</strong><small>{plan.exit ? "Check the alert" : `Review by ${timestamp(plan.reviewAt)}`}</small>
            </button>
          </li>)}</ul>
        </details>}
      </div>
    </section>
  );
}
