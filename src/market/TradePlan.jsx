import { useState } from "react";
import { reviewDeadline } from "../../shared/trade-plan.js";
import Icon from "./Icon.jsx";
import { money, tickerOf, timestamp } from "./format.js";

const actions = {
  BUY: { label: "BUY", caption: "A buy setup is ready", icon: "trend" },
  SELL: { label: "SELL", caption: "Check whether to sell", icon: "down" },
  WAIT: { label: "WAIT", caption: "Wait before buying", icon: "clock" },
  HOLD: { label: "HOLD", caption: "Your buy is still within the plan", icon: "check" },
  REVIEW: { label: "REVIEW", caption: "Your planned hold time is up", icon: "clock" },
  CHECKING: { label: "Checking", caption: "Loading the latest prices", icon: "refresh" },
  WATCH: { label: "WATCH", caption: "Price chart", icon: "chart" },
};

function statusFor(data, error, tracked, chartOnly, monitorOnline) {
  if (tracked?.exit) {
    const exit = tracked.exit;
    if (exit.kind === "time") return { action: "REVIEW", reason: "Check your position now. The plan has reached its review time." };
    if (exit.kind === "both") return { action: "REVIEW", caption: "Both sell levels were reached", reason: "Both levels were reached in one price bar. Check your broker and the current price." };
    const level = money(exit.price, data?.asset.currency ?? tracked.currency);
    const reason = {
      stop: `The price reached your loss limit at ${level}.`,
      target: `The price reached your profit level at ${level}.`,
      signal: "A new sell signal appeared after you started tracking this buy.",
    };
    return { action: "SELL", reason: reason[exit.kind] };
  }
  if (tracked) {
    if (!monitorOnline) return { action: "WAIT", caption: "Background scanner offline", reason: "Your plan is saved. Check the price in your broker app while the scanner is offline." };
    const insideLevels = !error && data?.feedStatus === "updating" && data?.asOf >= tracked.startedAt
      && data.price > tracked.stop && data.price < tracked.target;
    return insideLevels
      ? { action: "HOLD", reason: "The price is between your two sell levels." }
      : { action: "WAIT", caption: "Checking your buy", reason: "The scanner will check new prices against your sell levels." };
  }
  if (chartOnly) return { action: "WATCH", reason: "Pick a stock, ETF or coin to see a trade plan." };
  if (error) return { action: "WAIT", reason: "The price feed is reconnecting. Check again when new prices come in." };
  const setup = data?.setup;
  return setup ? { action: setup.action, reason: setup.reason, next: setup.next } : { action: "CHECKING" };
}

function TrackBuy({ data, suggestion, currency, save, cancel }) {
  const [initial] = useState(suggestion);
  const [issue, setIssue] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const [entry, stop, target] = ["entry", "stop", "target"].map((key) => Number(fields.get(key)));
    if (![entry, stop, target].every(Number.isFinite) || !(0 < stop && stop < entry && entry < target)) {
      setIssue("Enter a loss level below your buy price and a profit level above it.");
      return;
    }
    const startedAt = Date.now();
    const marketClose = data?.feedStatus === "updating" ? data.sessionCloseAt : null;
    const reviewAt = Math.max(startedAt, initial?.reviewAt ?? reviewDeadline(startedAt, marketClose));
    setSaving(true);
    setIssue("");
    try {
      await save({ entry, stop, target, startedAt, reviewAt, currency });
    } catch (error) {
      setIssue(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="track-form" onSubmit={submit}>
      <p>Enter your buy price and the two prices where you would sell.</p>
      <div className="track-fields">
        <label>Buy price<input required type="number" name="entry" min="0" step="any" defaultValue={initial?.entry} /></label>
        <label>Loss limit<input required type="number" name="stop" min="0" step="any" defaultValue={initial?.stop} /></label>
        <label>Profit level<input required type="number" name="target" min="0" step="any" defaultValue={initial?.target} /></label>
      </div>
      {issue && <p className="error-text" role="alert">{issue}</p>}
      <div className="trade-controls">
        <button type="submit" className="button primary" disabled={saving}>{saving ? "Saving…" : "Start tracking"}</button>
        <button type="button" className="button subtle" onClick={cancel} disabled={saving}>Cancel</button>
      </div>
    </form>
  );
}

export default function TradePlan({ asset, symbol, data, error, tracked, monitorOnline, track, clear }) {
  const [editing, setEditing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState("");
  const chartOnly = asset?.chartOnly ?? data?.asset.chartOnly;
  const current = statusFor(data, error, tracked, chartOnly, monitorOnline);
  const { label, caption, icon } = actions[current.action];
  const suggested = !error && current.action === "BUY" ? data.setup.plan : null;
  const plan = tracked ?? suggested;
  const currency = asset?.currency ?? data?.asset.currency ?? tracked?.currency;
  const ticker = asset?.ticker ?? tickerOf(symbol);

  async function stopTracking() {
    setClearing(true);
    setClearError("");
    try { await clear(); }
    catch (issue) { setClearError(issue.message); }
    finally { setClearing(false); }
  }

  return (
    <section className={`panel trade-card trade-${current.action.toLowerCase()}`} id="trade-plan" aria-labelledby="trade-title">
      <header className="trade-card-header">
        <h2 id="trade-title">Trade plan</h2>
        <span>{ticker} · {tracked ? "Tracked buy" : chartOnly ? "Price only" : "5-minute check"}</span>
      </header>
      <div className="trade-card-body" role="status" aria-atomic="true">
        <strong className="trade-command"><Icon name={icon} size={18} />{label}</strong>
        <div className="trade-explanation"><strong>{current.caption ?? caption}</strong>{current.reason && <p>{current.reason}</p>}</div>
      </div>
      {plan ? <>
        <dl className="trade-plan">
          <div><dt>{tracked ? "Your buy" : "Buy near"}</dt><dd>{money(plan.entry, currency)}</dd></div>
          <div><dt>Loss limit</dt><dd>{money(plan.stop, currency)}</dd></div>
          <div><dt>Profit level</dt><dd>{money(plan.target, currency)}</dd></div>
        </dl>
        <dl className="trade-rules">
          <div><dt>How long to hold</dt><dd>Review by {timestamp(plan.reviewAt)}. Check sooner if the price reaches either sell level.</dd></div>
          <div><dt>When to sell</dt><dd>Check if the price falls to the loss limit, rises to the profit level or a SELL signal appears.</dd></div>
        </dl>
      </> : current.next && <p className="trade-next">{current.next}</p>}
      {tracked?.exit && <p className="trade-next">Checked at {timestamp(tracked.exit.at)}.</p>}
      {tracked ? <div className="trade-controls"><button type="button" className="button subtle" onClick={stopTracking} disabled={clearing}>
        {clearing ? "Saving…" : "Stop tracking"}</button></div>
        : editing ? <TrackBuy data={data} currency={currency} suggestion={suggested} cancel={() => setEditing(false)}
          save={async (next) => { await track(next); setEditing(false); }} />
          : !chartOnly && <div className="trade-controls"><button type="button" className="button subtle" onClick={() => setEditing(true)}>Track a buy</button></div>}
      {clearError && <p className="error-text fine" role="alert">{clearError}</p>}
      {tracked && <p className="trade-foot">The background scanner checks your buy while the chart is closed.</p>}
    </section>
  );
}
