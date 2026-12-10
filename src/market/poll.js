import { useEffect, useState } from "react";
import { api } from "./format.js";

export function usePolling(url, interval, expire, { delay = 0, refreshKey = 0 } = {}) {
  const [latest, setLatest] = useState(null);
  const [failure, setFailure] = useState(null);

  useEffect(() => {
    if (!url) return undefined;
    const controller = new AbortController();
    let timer;
    let loading = false;

    async function refresh() {
      if (loading || controller.signal.aborted) return;
      window.clearTimeout(timer);
      loading = true;
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(28_000)]);
        const data = await api(url, { signal });
        if (!controller.signal.aborted) {
          setLatest({ url, data });
          setFailure(null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          if (error.status === 401) expire();
          else setFailure({ url, message: error.message });
        }
      } finally {
        loading = false;
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, interval);
      }
    }

    function onVisible() {
      if (!document.hidden) refresh();
    }
    timer = window.setTimeout(refresh, delay);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url, interval, expire, delay, refreshKey]);

  return {
    data: latest?.url === url ? latest.data : null,
    error: failure?.url === url ? failure.message : null,
  };
}
