import { useCallback, useEffect, useState } from "react";
import AgentPanel from "./market/AgentPanel.jsx";
import { MarketMap, PricePanel } from "./market/Dashboard.jsx";
import Login, { Brand } from "./market/Login.jsx";
import Icon from "./market/Icon.jsx";
import ScannerPanel from "./market/ScannerPanel.jsx";
import TradePlan from "./market/TradePlan.jsx";
import { api, DEFAULT_SYMBOL } from "./market/format.js";
import { usePolling } from "./market/poll.js";
import { useTradePlans } from "./market/positions.js";

function MarketDesk({ username, expire }) {
  const [selectedSymbol, setSymbol] = useState(() => new URLSearchParams(window.location.search).get("symbol") ?? DEFAULT_SYMBOL);
  const [view, setView] = useState("live");
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const { monitor, error: monitorError, moveError, track, clear } = useTradePlans(username, expire);
  const { data: market } = usePolling("/api/market", 60_000, expire);
  const { data: directory, error: directoryError } = usePolling("/api/instruments", 5 * 60_000, expire);
  const symbol = directory?.rows.some((row) => row.symbol === selectedSymbol) ? selectedSymbol : DEFAULT_SYMBOL;
  const plan = monitor?.positions.find((item) => item.symbol === symbol);
  const { data: daily, error: dailyError } = usePolling(view === "daily" ? `/api/analysis?symbol=${encodeURIComponent(symbol)}` : null, 60_000, expire);
  const { data: agent, error: agentError } = usePolling(`/api/agent?symbol=${encodeURIComponent(symbol)}`, 15_000, expire);
  const selected = daily?.asset ?? directory?.rows.find((row) => row.symbol === symbol) ?? agent?.asset;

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
          <a className="market-jump" href="#market-map"><Icon name="search" size={16} /> Find a market</a>
        </div>
        {logoutError && <div className="notice" role="alert"><Icon name="warning" size={16} />{logoutError}</div>}
        <ScannerPanel monitor={monitor} error={monitorError} moveError={moveError} select={select} />
        <div className="market-workspace">
          <div className="market-main">
            <PricePanel asset={selected} symbol={symbol} detail={daily} view={view} changeView={setView}
              loading={!daily && !dailyError} />
            <MarketMap directory={directory} directoryError={directoryError} benchmarks={market?.benchmarks}
              scannedAt={market?.scannedAt} symbol={symbol} select={select} expire={expire} />
          </div>
          <div className="market-side">
            <TradePlan key={symbol} asset={selected} symbol={symbol} data={agent} error={agentError}
              tracked={plan} monitorOnline={monitor?.online && !monitorError}
              track={(next) => track(symbol, next)} clear={() => clear(plan.id)} />
            <AgentPanel symbol={symbol} data={agent} error={agentError} expire={expire} applyChart={applyChart} />
          </div>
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
