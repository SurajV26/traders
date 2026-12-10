import { useCallback, useEffect, useState } from "react";
import AgentPanel from "./market/AgentPanel.jsx";
import { MarketMap, PricePanel } from "./market/Dashboard.jsx";
import Login, { Brand } from "./market/Login.jsx";
import Icon from "./market/Icon.jsx";
import { api, DEFAULT_SYMBOL } from "./market/format.js";
import { usePolling } from "./market/poll.js";

function MarketDesk({ username, expire }) {
  const [symbol, setSymbol] = useState(DEFAULT_SYMBOL);
  const [view, setView] = useState("live");
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const { data: market } = usePolling("/api/market", 60_000, expire);
  const { data: heatmap, error: mapError } = usePolling("/api/heatmap", 60_000, expire);
  const { data: daily, error: dailyError } = usePolling(view === "daily" ? `/api/analysis?symbol=${encodeURIComponent(symbol)}` : null, 60_000, expire);
  const { data: agent, error: agentError } = usePolling(`/api/agent?symbol=${encodeURIComponent(symbol)}`, 15_000, expire);
  const rows = heatmap?.rows ?? (market?.rows ?? []).map((row) => ({
    ...row, price: row.close, status: row.status === "ready" ? "daily" : row.status,
  }));
  const selected = market?.rows.find((row) => row.symbol === symbol) ?? rows.find((row) => row.symbol === symbol)
    ?? daily?.asset ?? agent?.asset;

  function select(next) {
    setSymbol(next);
    document.getElementById("price-panel")?.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function applyChart(action) {
    if (action.view === "live" || action.view === "daily") setView(action.view);
    select(action.symbol);
  }

  async function signOut() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      await api("/api/auth/logout", { method: "POST" });
      expire();
    } catch (error) {
      if (error.status === 401) expire();
      else setLogoutError(error.message);
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <header className="topbar private-topbar">
        <div className="topbar-inner">
          <Brand />
          <div className="profile">
            <span>{username}</span>
            <button type="button" className="button subtle" onClick={signOut} disabled={loggingOut}>
              {loggingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      </header>
      <main className="desk private-desk">
        <div className="page-heading">
          <h1>Market desk</h1>
          {heatmap && <span className="desk-status"><i />{heatmap.rows.filter((row) => row.status === "updating").length} feeds updating</span>}
        </div>
        {logoutError && <div className="notice" role="alert"><Icon name="warning" size={16} />{logoutError}</div>}
        <div className="market-workspace">
          <div className="market-main">
            <PricePanel asset={selected} symbol={symbol} detail={daily} view={view} changeView={setView}
              loading={!daily && !dailyError} agent={agent} agentError={agentError} />
            <MarketMap rows={rows} benchmarks={market?.benchmarks} scannedAt={market?.scannedAt}
              updatedAt={heatmap?.at} error={mapError} symbol={symbol} select={select} />
          </div>
          <AgentPanel symbol={symbol} data={agent} error={agentError} expire={expire} applyChart={applyChart} />
        </div>
      </main>
    </>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [issue, setIssue] = useState("");
  const [checkCount, setCheckCount] = useState(0);
  const recheck = () => setCheckCount((count) => count + 1);

  useEffect(() => {
    const controller = new AbortController();
    api("/api/auth/session", { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) {
        setSession(result);
        setIssue("");
      }
    }).catch((error) => {
      if (!controller.signal.aborted) setIssue(error.message);
    });
    return () => controller.abort();
  }, [checkCount]);

  const expire = useCallback(() => {
    setSession({ authenticated: false, needsSetup: false, username: null });
  }, []);

  if (!session) return <main className="access-page"><section className="access-card">
    <Brand /><h1>{issue ? "Dashboard unavailable" : "Checking login"}</h1>
    {issue && <><p role="alert">{issue}</p><button className="button primary access-retry" type="button" onClick={recheck}>Retry</button></>}
  </section></main>;
  if (session.authenticated) return <MarketDesk username={session.username} expire={expire} />;
  return <Login key={String(session.needsSetup)} setup={session.needsSetup} complete={setSession} recheck={recheck} />;
}
