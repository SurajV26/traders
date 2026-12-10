import Icon from "./Icon.jsx";
import { Action } from "./Dashboard.jsx";
import { fullDate, money, number, tickerOf, timestamp, tone } from "./format.js";

const quantity = (value) => number(value, Number.isInteger(value) ? 0 : 6);

export default function PaperJournal({ paper, mode, toggle, saving, error }) {
  if (!paper) return <section className="panel journal-empty"><Icon name="wallet" /><p>{error ?? "Loading the paper journal…"}</p></section>;
  const { wallets, positions, pending, fills, enabled } = paper;
  const demo = mode === "demo";
  return (
    <div className="journal">
      <div className="wallets">
        {wallets.map((wallet) => (
          <article className="panel wallet" key={wallet.currency}>
            <h2><Icon name="wallet" />{wallet.currency} paper wallet</h2>
            <strong>{money(wallet.equity, wallet.currency)}</strong>
            <dl><div><dt>Available cash</dt><dd>{money(wallet.cash, wallet.currency)}</dd></div>
              <div><dt>Net P&L</dt><dd className={tone(wallet.pnl)}>{wallet.pnl > 0 ? "+" : ""}{money(wallet.pnl, wallet.currency)}</dd></div>
              <div><dt>Starting balance</dt><dd>{money(wallet.starting, wallet.currency)}</dd></div>
            </dl>
          </article>
        ))}
        <article className="panel automation-card">
          <h2><Icon name="bolt" />Automatic paper entries</h2>
          <p>{demo ? "This journal replays the rules against the demo candles." : "The local server scans every 15 minutes. Paper fills appear after the daily candle closes."}</p>
          {demo ? <span className="status-chip demo-chip"><i />Demo replay</span> :
            <button type="button" role="switch" aria-label="Automatic paper entries" aria-checked={enabled} disabled={saving}
              className={`toggle ${enabled ? "enabled" : ""}`} onClick={() => toggle(!enabled)}>
              <i />{saving ? "Saving…" : enabled ? "Entries on" : "Entries paused"}
            </button>}
          <small>Open positions can still exit when entries are paused.</small>
          {error && <p className="error-text" role="alert">{error}</p>}
        </article>
      </div>
      <section className="panel journal-panel" aria-labelledby="positions-title">
        <div className="panel-heading"><h2 id="positions-title">Open positions</h2><span className="muted">{positions.length} open</span></div>
        <div className="table-wrap">
          <table><thead><tr><th>Asset</th><th>Units</th><th>Entry</th><th>Last mark</th><th>Stop</th><th>Target</th><th>Net P&L</th></tr></thead>
            <tbody>{positions.map((item) => (
              <tr key={item.symbol}><td><strong>{tickerOf(item.symbol)}</strong></td><td className="numeric">{quantity(item.qty)}</td>
                <td className="numeric">{money(item.entry, item.currency)}</td>
                <td className="numeric">{money(item.mark.price, item.currency)}<small>{fullDate(item.mark.date)}</small></td>
                <td className="numeric">{money(item.stop, item.currency)}</td><td className="numeric">{money(item.target, item.currency)}</td>
                <td className={`numeric ${tone(item.pnl)}`}>{money(item.pnl, item.currency)}</td></tr>
            ))}</tbody>
          </table>
          {!positions.length && <p className="empty-line">No open paper positions.</p>}
        </div>
      </section>
      <section className="panel journal-panel" aria-labelledby="queue-title">
        <div className="panel-heading"><h2 id="queue-title">Order queue</h2><span className="muted">Next eligible open</span></div>
        <div className="table-wrap">
          <table><thead><tr><th>Asset</th><th>Side</th><th>Signal date</th><th>Queued</th></tr></thead>
            <tbody>{pending.map((item) => (
              <tr key={item.symbol}><td><strong>{tickerOf(item.symbol)}</strong></td><td><Action value={item.action} /></td>
                <td>{fullDate(item.date)}</td><td>{timestamp(item.queuedAt)}</td></tr>
            ))}</tbody>
          </table>
          {!pending.length && <p className="empty-line">New paper orders will appear here when the rules qualify.</p>}
        </div>
      </section>
      <section className="panel journal-panel" aria-labelledby="fills-title">
        <div className="panel-heading"><h2 id="fills-title">Fill history</h2><span className="muted">Modeled costs included</span></div>
        <div className="table-wrap journal-history">
          <table><thead><tr><th>Date</th><th>Asset</th><th>Side</th><th>Units</th><th>Fill</th><th>Reason</th><th>Realized P&L</th></tr></thead>
            <tbody>{fills.map((item) => (
              <tr key={`${item.at}-${item.symbol}-${item.side}`}><td>{fullDate(item.date)}</td><td><strong>{tickerOf(item.symbol)}</strong></td>
                <td><Action value={item.side} /></td><td className="numeric">{quantity(item.qty)}</td><td className="numeric">{money(item.price, item.currency)}</td>
                <td>{item.reason}</td><td className={`numeric ${tone(item.pnl)}`}>{money(item.pnl, item.currency)}</td></tr>
            ))}</tbody>
          </table>
          {!fills.length && <p className="empty-line">No paper fills yet.</p>}
        </div>
      </section>
    </div>
  );
}
