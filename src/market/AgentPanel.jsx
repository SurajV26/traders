import { useState } from "react";
import Icon from "./Icon.jsx";
import { api, money, tradeTimestamp, percent, tickerOf, tone } from "./format.js";

function SourceLinks({ sources }) {
  return sources?.length > 0 && <ul className="agent-sources">
    {sources.filter((item) => item.url).map((item, index) => (
      <li key={`${item.url}-${index}`}><a href={item.url} target="_blank" rel="noreferrer">
        <span>{item.title ?? item.name}</span><Icon name="arrow" size={13} />
      </a>{item.outlet && <small>{item.outlet} · {item.at ? tradeTimestamp(Date.parse(item.at)) : ""}</small>}</li>
    ))}
  </ul>;
}

export default function AgentPanel({ symbol, data, error, expire, applyChart }) {
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState(null);
  const [asking, setAsking] = useState(false);
  const [requestError, setRequestError] = useState("");

  async function ask(text) {
    const prompt = text.trim();
    if (!prompt || asking) return;
    setAsking(true);
    setRequestError("");
    try {
      const response = await api("/api/agent/ask", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, question: prompt }), signal: AbortSignal.timeout(46_000),
      });
      setReply({ ...response, question: prompt });
      setQuestion("");
      if (response.action) applyChart(response.action);
    } catch (error) {
      if (error.status === 401) expire();
      else setRequestError(error.message);
    } finally {
      setAsking(false);
    }
  }

  const setup = data?.setup;
  const modelReady = data?.model.state === "ready";
  const modelLabel = modelReady ? data.model.name : data?.model.state === "starting" || data?.model.state === "available" ? "Starting AI" : "Live data";
  const currency = data?.asset.currency;
  return (
    <aside className="panel agent-panel" aria-labelledby="agent-title">
      <header className="agent-heading">
        <span className="agent-icon"><Icon name="bolt" size={20} /></span>
        <div><h2 id="agent-title">AI Market Agent</h2><p>{data?.asset.ticker ?? tickerOf(symbol)} {data?.asOf ? `· ${tradeTimestamp(data.asOf)}` : ""}</p></div>
        <span className={`status-chip ${modelReady ? "paper-chip" : "closed-chip"}`}><i />{modelLabel}</span>
      </header>
      {data?.summary && !error && <p className="agent-brief">{data.summary}</p>}
      {setup?.levels && !error && <dl className="agent-levels">
        <div><dt>Recent low</dt><dd>{money(setup.levels.support, currency)}</dd></div>
        <div><dt>Recent high</dt><dd>{money(setup.levels.resistance, currency)}</dd></div>
        <div><dt>5m trend</dt><dd className={setup.trend}>{setup.trend === "up" ? "Up" : setup.trend === "down" ? "Down" : "Mixed"}</dd></div>
      </dl>}
      {data && !error && <div className="agent-context">
        {!data.asset.chartOnly && <span><span>Daily check</span> <b>{data.dailyAction}</b></span>}
        <span><span>{data.benchmark.name}</span> <b className={tone(data.benchmark.change)}>{percent(data.benchmark.change)}</b></span>
        {data.priceSource?.url && <a href={data.priceSource.url} target="_blank" rel="noreferrer">{data.priceSource.name} <Icon name="arrow" size={12} /></a>}
      </div>}
      {data?.risk && <a className="risk-link" href={data.risk.url} target="_blank" rel="noreferrer"><Icon name="warning" size={16} />{data.risk.title}</a>}

      <section className="agent-conversation" aria-label="Ask Axiom">
        {reply && <div className="agent-reply" aria-live="polite">
          <p className="agent-question">{reply.question}</p>
          <small>{reply.model} · {tickerOf(reply.symbol)}</small>
          <p>{reply.answer}</p>
          <SourceLinks sources={reply.sources} />
        </div>}
        <div className="agent-prompts">
          <button type="button" disabled={asking} onClick={() => ask("Why this signal?")}>Why this signal?</button>
          <button type="button" disabled={asking} onClick={() => ask("Latest market news")}>Latest news</button>
        </div>
        <form className="agent-input" onSubmit={(event) => { event.preventDefault(); ask(question); }}>
          <input aria-label="Ask the market agent" autoComplete="off" maxLength={600} placeholder="Ask why, or type Show BTC daily"
            value={question} onChange={(event) => setQuestion(event.target.value)} />
          <button type="submit" className="button primary" disabled={asking || !question.trim()}>{asking ? "Checking…" : "Ask"}</button>
        </form>
        {requestError && <p className="error-text fine" role="alert">{requestError}</p>}
      </section>

      <details className="agent-headlines" open>
        <summary>Market headlines</summary>
        <SourceLinks sources={[...(data?.news ?? []), ...(data?.globalNews ?? [])]} />
        {data && !data.news.length && !data.globalNews.length && <p className="empty-line">Waiting for recent headlines.</p>}
      </details>
    </aside>
  );
}
