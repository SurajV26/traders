import { useState } from "react";
import Icon from "./Icon.jsx";
import { PriceChart, Sparkline } from "./Charts.jsx";
import IntradayChart from "./IntradayChart.jsx";
import { fullDate, money, percent, tickerOf, timestamp, tone, tradeTimestamp } from "./format.js";
import { usePolling } from "./poll.js";

const ranges = [["1M", 31], ["3M", 92], ["6M", 183], ["1Y", 366]];
const PAGE_SIZE = 9;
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

export function PricePanel({ asset, symbol, detail, view, changeView, loading }) {
  const [days, setDays] = useState(92);
  const live = view === "live";
  const quote = detail?.quote ?? asset;
  const ticker = asset?.ticker ?? tickerOf(symbol);
  return (
    <section className="panel price-panel" id="price-panel" aria-labelledby="asset-title">
      <div className="price-header">
        <div className="instrument-title">
          <span className="asset-avatar" aria-hidden="true">{ticker.slice(0, 1)}</span>
          <div><h2 id="asset-title">{asset?.name ?? ticker}</h2>{asset && <span className="muted">{ticker} · {asset.exchange ?? asset.market}</span>}</div>
        </div>
        <div className="segmented chart-mode" aria-label="Chart timeframe">
          <button type="button" aria-pressed={live} onClick={() => changeView("live")}>Live</button>
          <button type="button" aria-pressed={!live} onClick={() => changeView("daily")}>Daily</button>
        </div>
      </div>
      {live ? <IntradayChart key={symbol} symbol={symbol} market={asset?.market} openDaily={() => changeView("daily")} /> : (
        <>
          <div className="daily-quote">
            <div className="quote-row">
              <span className="big-price">{money(quote?.close, quote?.currency, asset?.market === "Forex" ? 4 : undefined)}</span>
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
          {detail?.candles?.length ? <PriceChart key={`${symbol}-${days}`} candles={detail.candles} currency={detail.asset.currency} days={days}
            digits={asset?.market === "Forex" ? 4 : undefined} />
            : <div className="chart-placeholder"><Icon name="chart" size={27} /><strong>{loading ? "Loading daily candles" : "Price history unavailable"}</strong>
              <p>{quote?.issue ?? "The daily chart needs recent price history."}</p></div>}
        </>
      )}
    </section>
  );
}

export function MarketMap({ directory, directoryError, benchmarks, scannedAt, symbol, select, expire }) {
  const [market, setMarket] = useState("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const groups = directory?.markets ?? [];
  const rows = directory?.rows ?? [];
  const search = query.trim().toLowerCase();
  const filtered = rows.filter((row) => (market === "All" || row.market === market)
    && [row.name, row.ticker, row.symbol, row.exchange].some((value) => value.toLowerCase().includes(search)));
  const featured = !search && market === "All" ? groups.map((group) => filtered.find((row) => row.market === group)).filter(Boolean) : [];
  const results = [...featured, ...filtered.filter((row) => !featured.includes(row))];
  const lastPage = Math.max(0, Math.ceil(results.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const visible = results.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const quotePath = visible.length ? `/api/heatmap?symbols=${encodeURIComponent(visible.map((row) => row.symbol).join(","))}` : null;
  const { data: quotes, error } = usePolling(quotePath, 60_000, expire, { delay: 250 });
  const livePrices = new Map(quotes?.rows.map((row) => [row.symbol, row]));

  function chooseMarket(value) {
    setMarket(value);
    setPage(0);
  }

  function enterSearch(value) {
    setQuery(value);
    setMarket("All");
    setPage(0);
  }

  return (
    <section className="panel market-map" id="market-map" aria-labelledby="map-title">
      <div className="panel-heading">
        <h2 id="map-title"><Icon name="overview" /> Find a market</h2>
        {directory && <span className="muted">{rows.length} tickers</span>}
      </div>
      <label className="market-search"><Icon name="search" size={17} />
        <input type="search" aria-label="Search name or ticker" placeholder="Search name or ticker" maxLength={80}
          value={query} onChange={(event) => enterSearch(event.target.value)} />
      </label>
      <div className="segmented market-filters" aria-label="Market filter">
        {["All", ...groups].map((item) => <button type="button" key={item} aria-pressed={market === item} onClick={() => chooseMarket(item)}>{item}</button>)}
      </div>
      {(error || directoryError) && <p className="map-error" role="status">Market data is reconnecting.</p>}
      <div className="map-grid">
        {visible.map((row) => {
          const price = livePrices.get(row.symbol);
          return <button className={`map-tile tile-${tone(price?.change)}`} key={row.symbol} type="button"
            aria-pressed={symbol === row.symbol} onClick={() => select(row.symbol)}
            title={price?.asOf && (Number.isFinite(price.asOf) ? tradeTimestamp(price.asOf) : fullDate(price.asOf)) || undefined}>
            <span className="map-tile-name"><strong>{row.name}</strong><small>{row.ticker} · {row.exchange}</small></span>
            <span><b>{money(price?.price, row.currency, row.market === "Forex" ? 4 : undefined)}</b>
              <small className={`map-status status-${price?.status ?? "pending"}`}>{mapStatuses[price?.status] ?? (error ? "Retrying" : "Loading")}</small></span>
            {Number.isFinite(price?.change) && <b className={tone(price.change)}>{percent(price.change)}</b>}
          </button>;
        })}
      </div>
      {!visible.length && <p className="empty-line">{directory ? "No matches. Try a name or ticker." : "Loading the market list."}</p>}
      {visible.length > 0 && <div className="market-pages">
        <span>{currentPage * PAGE_SIZE + 1}–{currentPage * PAGE_SIZE + visible.length} of {results.length}</span>
        {lastPage > 0 && <div className="segmented" aria-label="Market pages">
          <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
          <button type="button" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>Next</button>
        </div>}
      </div>}
      {benchmarks?.length > 0 && <details className="map-benchmarks">
        <summary>Global benchmarks <span>{scannedAt && timestamp(scannedAt)}</span></summary>
        <Benchmarks rows={benchmarks} />
      </details>}
    </section>
  );
}
