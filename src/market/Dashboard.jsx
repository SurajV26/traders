import { useState } from "react";
import Icon from "./Icon.jsx";
import { PriceChart, Sparkline } from "./Charts.jsx";
import IntradayChart from "./IntradayChart.jsx";
import TradeSignal from "./TradeSignal.jsx";
import { fullDate, MARKETS, money, percent, tickerOf, timestamp, tone, tradeTimestamp } from "./format.js";

const ranges = [["1M", 31], ["3M", 92], ["6M", 183], ["1Y", 366]];
const names = { India: "NSE", US: "US stocks", Crypto: "Crypto" };
const mapStatuses = { updating: "Live", closed: "Closed", delayed: "Delayed", stale: "Stale", unavailable: "Unavailable", daily: "Daily close" };

export function Action({ value = "WAIT" }) {
  return <span className={`action action-${value.toLowerCase()}`}>{value}</span>;
}

function Benchmarks({ rows }) {
  return <div className="benchmarks">
    {rows.map((item) => (
      <article className="benchmark" key={item.symbol} title={item.asOf ? `${item.source?.name} · ${fullDate(item.asOf)}` : undefined}>
        <div className="bench-label"><h2>{item.name}</h2></div>
        <div className="bench-price">
          <div><strong>{money(item.close, item.currency)}</strong><span className={tone(item.change)}>{item.status === "stale" ? "Stale close" : percent(item.change)}</span></div>
          <Sparkline values={item.sparkline} rising={item.change >= 0} width={40} height={23} />
        </div>
      </article>
    ))}
  </div>;
}

export function PricePanel({ asset, symbol, detail, view, changeView, loading, agent, agentError }) {
  const [days, setDays] = useState(92);
  const live = view === "live";
  const quote = detail?.quote ?? asset;
  const ticker = asset?.ticker ?? tickerOf(symbol);
  return (
    <section className="panel price-panel" id="price-panel" aria-labelledby="asset-title">
      <div className="price-header">
        <div className="instrument-title">
          <span className="asset-avatar" aria-hidden="true">{ticker.slice(0, 1)}</span>
          <div><h2 id="asset-title">{asset?.name ?? ticker}</h2>{asset && <span className="muted">{ticker} · {names[asset.market]}</span>}</div>
        </div>
        <div className="segmented chart-mode" aria-label="Chart timeframe">
          <button type="button" aria-pressed={live} onClick={() => changeView("live")}>Live</button>
          <button type="button" aria-pressed={!live} onClick={() => changeView("daily")}>Daily</button>
        </div>
      </div>
      <TradeSignal data={agent} error={agentError} />
      {live ? <IntradayChart key={symbol} symbol={symbol} market={asset?.market} openDaily={() => changeView("daily")} /> : (
        <>
          <div className="daily-quote">
            <div className="quote-row">
              <span className="big-price">{money(quote?.close, quote?.currency)}</span>
              {Number.isFinite(quote?.change) && <span className={`quote-change ${tone(quote.change)}`}><Icon name={quote.change < 0 ? "down" : "trend"} size={15} />{percent(quote.change)}</span>}
            </div>
            <div className="segmented chart-ranges" aria-label="Chart date range">
              {ranges.map(([label, range]) => <button key={range} type="button" aria-pressed={days === range} onClick={() => setDays(range)}>{label}</button>)}
            </div>
          </div>
          <p className="quote-source">
            {quote?.asOf ? <><Icon name="clock" size={13} />{quote.status === "stale" ? "Stale close" : "Last completed close"} · {fullDate(quote.asOf)} ·
              {quote.source?.url && <a href={quote.source.url} target="_blank" rel="noreferrer">{quote.source.name}</a>}</> : "Waiting for a completed market close"}
          </p>
          {detail?.candles?.length ? <PriceChart key={`${symbol}-${days}`} candles={detail.candles} currency={detail.asset.currency} days={days} />
            : <div className="chart-placeholder"><Icon name="chart" size={27} /><strong>{loading ? "Loading daily candles" : "Price history unavailable"}</strong>
              <p>{quote?.issue ?? "The daily chart needs recent price history."}</p></div>}
        </>
      )}
    </section>
  );
}

export function MarketMap({ rows, benchmarks, scannedAt, updatedAt, error, symbol, select }) {
  const [market, setMarket] = useState("All markets");
  const filtered = market === "All markets" ? rows : rows.filter((row) => row.market === market);
  return (
    <section className="panel market-map" aria-labelledby="map-title">
      <div className="panel-heading">
        <h2 id="map-title"><Icon name="overview" /> Market map</h2>
        <span className="muted">{updatedAt ? timestamp(updatedAt) : "Daily closes"}</span>
      </div>
      <div className="segmented market-filters" aria-label="Market filter">
        {MARKETS.map((item) => <button type="button" key={item} aria-pressed={market === item} onClick={() => setMarket(item)}>{item}</button>)}
      </div>
      {error && <p className="map-error" role="status">Market map will retry automatically.</p>}
      <div className="map-grid">
        {filtered.map((row) => (
          <button className={`map-tile tile-${tone(row.change)}`} key={row.symbol} type="button"
            aria-pressed={symbol === row.symbol} onClick={() => select(row.symbol)}
            title={Number.isFinite(row.asOf) ? tradeTimestamp(row.asOf) : fullDate(row.asOf)}>
            <span><strong>{row.ticker}</strong><small className={`map-status status-${row.status}`}>{mapStatuses[row.status] ?? row.status}</small></span>
            <span><b>{money(row.price, row.currency)}</b><b className={tone(row.change)}>{percent(row.change)}</b></span>
          </button>
        ))}
      </div>
      {!filtered.length && <p className="empty-line">Waiting for market prices.</p>}
      <p className="map-basis">Equities since session open · Crypto over 24h · Daily close shown when needed</p>
      {benchmarks?.length > 0 && <details className="map-benchmarks">
        <summary>Global benchmarks <span>{scannedAt && timestamp(scannedAt)}</span></summary>
        <Benchmarks rows={benchmarks} />
      </details>}
    </section>
  );
}
