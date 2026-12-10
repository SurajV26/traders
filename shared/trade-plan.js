const MINUTE = 60_000;

export function reviewDeadline(from, sessionCloseAt) {
  const beforeClose = Number.isFinite(sessionCloseAt) ? sessionCloseAt - 5 * MINUTE : Infinity;
  return Math.min(from + 60 * MINUTE, beforeClose);
}

export function observedExit(plan, data) {
  if (!plan || plan.exit) return null;
  const { price, asOf, checkedAt, feedStatus, setup } = data;
  if (feedStatus === "updating" && asOf >= plan.startedAt && asOf <= plan.reviewAt && Number.isFinite(price)) {
    if (price <= plan.stop) return { kind: "stop", at: asOf, price };
    if (price >= plan.target) return { kind: "target", at: asOf, price };
    if (setup?.action === "SELL" && setup.closeAt >= plan.startedAt) return { kind: "signal", at: asOf, price };
  }
  if (checkedAt >= plan.reviewAt) return { kind: "time", at: plan.reviewAt };
  return null;
}
