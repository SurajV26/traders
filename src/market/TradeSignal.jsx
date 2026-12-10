import Icon from "./Icon.jsx";
import { money, timestamp } from "./format.js";

const actions = {
  BUY: { label: "BUY", caption: "Long entry setup", icon: "trend" },
  SELL: { label: "SELL", caption: "Exit setup for existing longs", icon: "down" },
  WAIT: { label: "WAIT", caption: "No trade yet", icon: "clock" },
  CHECKING: { label: "Checking", caption: "Market data loading", icon: "refresh" },
};

export default function TradeSignal({ data, error }) {
  const setup = error ? null : data?.setup;
  const action = setup?.action ?? (error ? "WAIT" : "CHECKING");
  const { label, caption, icon } = actions[action];
  const reason = error ? "Market data reconnect ho raha hai. Fresh signal ka wait karo." : setup?.reason;
  const closeAt = data?.feedStatus === "updating" ? setup?.closeAt : null;
  const plan = action === "BUY" ? setup.plan : null;
  const currency = data?.asset.currency;

  return (
    <section className={`trade-card trade-${action.toLowerCase()}`} aria-labelledby="trade-title">
      <header className="trade-card-header">
        <h3 id="trade-title">Trade signal <span>5 min</span></h3>
        {closeAt && <span className="trade-card-time">
          <Icon name="clock" size={13} /> Candle close <time dateTime={new Date(closeAt).toISOString()}>{timestamp(closeAt)}</time>
        </span>}
      </header>
      <div className="trade-card-body" role="status" aria-atomic="true">
        <strong className="trade-command"><span><Icon name={icon} size={21} /></span>{label}</strong>
        <div className="trade-explanation"><strong>{caption}</strong>{reason && <p>{reason}</p>}</div>
      </div>
      {plan && <dl className="trade-plan" aria-label="Buy setup levels">
        <div><dt>Entry reference</dt><dd>{money(plan.entry, currency)}</dd></div>
        <div><dt>Estimated stop</dt><dd>{money(plan.stop, currency)}</dd></div>
        <div><dt>Estimated target</dt><dd>{money(plan.target, currency)}</dd></div>
      </dl>}
    </section>
  );
}
