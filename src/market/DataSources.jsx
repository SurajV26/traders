import Icon from "./Icon.jsx";

const sources = [
  { name: "Yahoo Finance", type: "Prices", description: "Daily closes for the selected NSE and US stocks, crypto, indices, Brent and USD/INR. Coverage and delays vary by instrument.", label: "Data coverage", url: "https://help.yahoo.com/kb/SLN2310.html" },
  { name: "Groww", type: "Optional NSE prices", description: "Official historical market data with a locally configured access token and an eligible subscription. Yahoo Finance is the public fallback.", label: "Groww API", url: "https://groww.in/trade-api/docs/curl/backtesting" },
  { name: "GDELT", type: "Global headlines", description: "Searches international coverage of equities, oil and central banks. The dashboard shows the original outlet and when GDELT found the article.", label: "GDELT DOC API", url: "https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/" },
  { name: "Google News", type: "Instrument headlines", description: "Searches the past three days for asset names. Google News and CNBC World News also provide fallback global coverage.", label: "Google News", url: "https://news.google.com" },
  { name: "Coinbase Exchange", type: "Crypto prices", description: "Daily Bitcoin and Ethereum candles when Yahoo Finance is missing a recent close or sufficient price history.", label: "Coinbase market data", url: "https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles" },
];

export default function DataSources({ market }) {
  return (
    <div className="sources-view">
      <section className="sources-grid" aria-label="Connected data providers">
        {sources.map((source) => <article className="panel source-card" key={source.name}>
          <span className="source-kind"><Icon name={source.type.includes("headline") ? "news" : "chart"} />{source.type}</span>
          <h2>{source.name}</h2><p>{source.description}</p>
          <a href={source.url} target="_blank" rel="noreferrer">{source.label} <Icon name="arrow" size={15} /></a>
          {source.name === "Groww" && <small>{market?.growwConfigured ? "Local token configured. Instrument charts identify the provider in use." : "Optional token is currently unset."}</small>}
        </article>)}
      </section>
      <section className="panel methodology">
        <h2>How the signal works</h2>
        <ul>
          <li><strong>BUY</strong> requires the close above the 20-day EMA, the 20-day EMA above the 50-day EMA, RSI 14 between 52 and 72, at least 1.08× normal volume, ATR at most 9% of price, and a confirming benchmark. An unavailable company news search or a matching risk headline pauses the entry.</li>
          <li><strong>SELL</strong> signals an exit for an existing long when the close breaks below its 20-day EMA and momentum or trend is weak.</li>
          <li><strong>WAIT</strong> covers mixed indicators, missing confirmation and stale data. Headline matching looks for risk terms such as fraud and trading halts.</li>
          <li><strong>Paper risk</strong> uses up to 1% of settled wallet equity per setup and caps trade value at 20%. The stop and target are two and four ATRs from the fill. Entries are skipped if the open gaps by more than 1.25 ATR. Exits can gap beyond their stop.</li>
        </ul>
        <p>Price history and headline coverage have gaps. Backtests can understate real-world costs and losses. Market returns remain uncertain. <a href="https://investor.sebi.gov.in/spot-any-scam.html" target="_blank" rel="noreferrer">SEBI investor guidance <Icon name="arrow" size={14} /></a></p>
      </section>
    </div>
  );
}
