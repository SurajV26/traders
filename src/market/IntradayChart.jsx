import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import { PriceChart } from "./Charts.jsx";
import { api, money, percent, tone, tradeTimestamp } from "./format.js";

const RETRY_MS = 15_000;
const labels = {
  updating: "Updating",
  delayed: "Delayed feed",
  closed: "Market closed",
  stale: "Stale feed",
  unavailable: "Feed unavailable",
};

export default function IntradayChart({ symbol, market, openDaily }) {
  const [feed, setFeed] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    let running = false;

    async function read() {
      if (running || controller.signal.aborted) return;
      window.clearTimeout(timer);
      running = true;
      let delay = RETRY_MS;
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(22_000)]);
        const result = await api(`/api/intraday?symbol=${encodeURIComponent(symbol)}`, { signal });
        if (!controller.signal.aborted) {
          setFeed(result);
          setFailed(false);
          delay = result.refreshMs || RETRY_MS;
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        running = false;
        if (!controller.signal.aborted) timer = window.setTimeout(read, delay);
      }
    }

    function recheckWhenVisible() {
      if (!document.hidden) read();
    }

    read();
    window.addEventListener("online", read);
    document.addEventListener("visibilitychange", recheckWhenVisible);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener("online", read);
      document.removeEventListener("visibilitychange", recheckWhenVisible);
    };
  }, [symbol]);

  const status = failed || feed?.issue ? "Reconnecting" : labels[feed?.status] ?? "Connecting";
  const isUpdating = feed?.status === "updating" && !failed;
  const isClosed = feed?.status === "closed" && !failed;
  return (
    <>
      <div className="quote-row live-quote">
        <span className="big-price">{money(feed?.price, feed?.currency, market === "Forex" ? 4 : undefined)}</span>
        {Number.isFinite(feed?.change) && <span className={`quote-change ${tone(feed.change)}`} title={market === "Crypto" ? "24-hour change" : "Change since session open"}>
          <Icon name={feed.change < 0 ? "down" : "trend"} size={15} />{percent(feed.change)}
          <small>{market === "Crypto" ? "24h" : "session"}</small>
        </span>}
        <span className={`status-chip feed-status ${isUpdating ? "paper-chip" : isClosed ? "closed-chip" : "demo-chip"}`}>
          <i />{status}
        </span>
      </div>
      <div className="quote-source live-source">
        {feed?.asOf && <><Icon name="clock" size={13} />{feed.isTrade ? "Last trade" : "Last candle"}
          <time dateTime={new Date(feed.asOf).toISOString()}>{tradeTimestamp(feed.asOf)}</time>
          <span aria-hidden="true">·</span><a href={feed.source.url} target="_blank" rel="noreferrer">{feed.source.name}</a></>}
        {feed && <span className="refresh-note">{failed ? "Retrying automatically" : `Checks every ${feed.refreshMs / 1_000}s`}</span>}
      </div>
      {feed?.candles.length ? (
        <PriceChart candles={feed.candles} currency={feed.currency} live lastPrice={feed.price} digits={market === "Forex" ? 4 : undefined} />
      ) : (
        <div className="chart-placeholder">
          <Icon name="chart" size={28} />
          <strong>{feed || failed ? "Intraday data unavailable" : "Loading the market chart"}</strong>
          <p>{feed || failed ? "The chart will retry the price source automatically." : "Fetching five-minute candles."}</p>
          {(feed || failed) && <button type="button" className="button subtle" onClick={openDaily}>View daily chart</button>}
        </div>
      )}
    </>
  );
}
