import { useEffect, useState } from "react";
import { api } from "./format.js";
import { usePolling } from "./poll.js";

function savePlan(symbol, plan, legacy, signal) {
  return api("/api/positions", {
    method: "POST", signal, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ symbol, plan, legacy }),
  });
}

function legacyPlans(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "{}");
    return Object.entries(value ?? {});
  } catch {
    return [];
  }
}

export function useTradePlans(username, expire) {
  const key = `axiom.trade-plans.${username}`;
  const [refreshKey, setRefreshKey] = useState(0);
  const [moveError, setMoveError] = useState("");
  const { data, error } = usePolling("/api/monitor", 5_000, expire, { refreshKey });

  useEffect(() => {
    const legacy = legacyPlans(key);
    if (!legacy.length) return undefined;
    const controller = new AbortController();
    let retry;
    async function migrate() {
      try {
        for (const [symbol, plan] of legacy) {
          await savePlan(symbol, plan, true, AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]));
        }
        if (!controller.signal.aborted) {
          localStorage.removeItem(key);
          setMoveError("");
          setRefreshKey((count) => count + 1);
        }
      } catch (issue) {
        if (controller.signal.aborted) return;
        if (issue.status === 401) expire();
        else {
          setMoveError("Some browser plans are still waiting to move. The app will retry.");
          retry = window.setTimeout(migrate, 30_000);
        }
      }
    }
    void migrate();
    return () => { controller.abort(); window.clearTimeout(retry); };
  }, [expire, key]);

  async function change(request) {
    try {
      await request;
      setRefreshKey((count) => count + 1);
    } catch (issue) {
      if (issue.status === 401) expire();
      throw issue;
    }
  }

  return {
    monitor: data, error, moveError,
    track: (symbol, plan) => change(savePlan(symbol, plan, false, AbortSignal.timeout(12_000))),
    clear: (id) => change(api(`/api/positions?id=${id}`, { method: "DELETE", signal: AbortSignal.timeout(12_000) })),
  };
}
