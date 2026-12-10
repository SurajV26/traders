import { DAY } from "./calendar.js";

export const RULES = Object.freeze({
  fee: 0.001, slippage: 0.0005, risk: 0.01, allocation: 0.2,
  stopAtr: 2, targetAtr: 4, maxGapAtr: 1.25,
});

function average(values) {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function smooth(prior, value, n, alpha, index, values) {
  if (index < n - 1) return null;
  return prior === null ? average(values.slice(index - n + 1, index + 1)) : prior + alpha * (value - prior);
}

export function indicators(candles) {
  const closes = candles.map(({ close }) => close);
  const gains = [], losses = [], ranges = [];
  let ema20 = null, ema50 = null, atr = null, gain = null, loss = null;
  return candles.map((candle, index) => {
    const prev = candles[index - 1]?.close ?? candle.open;
    ema20 = smooth(ema20, candle.close, 20, 2 / 21, index, closes);
    ema50 = smooth(ema50, candle.close, 50, 2 / 51, index, closes);
    ranges.push(Math.max(candle.high - candle.low, Math.abs(candle.high - prev), Math.abs(candle.low - prev)));
    atr = smooth(atr, ranges.at(-1), 14, 1 / 14, index, ranges);
    if (index > 0) {
      gains.push(Math.max(0, candle.close - prev));
      losses.push(Math.max(0, prev - candle.close));
      gain = smooth(gain, gains.at(-1), 14, 1 / 14, index - 1, gains);
      loss = smooth(loss, losses.at(-1), 14, 1 / 14, index - 1, losses);
    }
    const rsi = gain === null ? null : loss === 0 ? (gain === 0 ? 50 : 100) : 100 - 100 / (1 + gain / loss);
    const priorVolumes = candles.slice(Math.max(0, index - 20), index).map(({ volume }) => volume);
    const typicalVolume = priorVolumes.length === 20 && priorVolumes.every(Number.isFinite) ? average(priorVolumes) : null;
    return { ema20, ema50, rsi, atr, volumeRatio: typicalVolume > 0 && candle.volume !== null ? candle.volume / typicalVolume : null };
  });
}

export function benchmarkTrend(series, candle) {
  if (!candle || !series?.candles.length) return null;
  const index = series.candles.findLastIndex((bar) => bar.closeAt <= candle.closeAt);
  if (index < 0 || candle.closeAt - series.candles[index].closeAt > 30 * 3_600_000) return null;
  const ema = series.studies[index].ema50;
  return ema === null ? null : series.candles[index].close >= ema;
}

export function technicalAction(candle, study, benchmarkUp) {
  if (!candle || !study?.ema50 || study.rsi === null || !study.atr) return "WAIT";
  if (candle.close < study.ema20 && (study.rsi <= 44 || study.ema20 < study.ema50)) return "SELL";
  if (candle.close > study.ema20 && study.ema20 > study.ema50 && study.rsi >= 52 && study.rsi <= 72
    && study.volumeRatio >= 1.08 && study.atr / candle.close <= 0.09 && benchmarkUp === true) return "BUY";
  return "WAIT";
}

export function signalFor(series, benchmark, benchmarkName, news, riskHeadline) {
  const candle = series.candles.at(-1);
  const study = series.studies.at(-1);
  const asOf = candle?.date ?? null;
  const empty = { action: "WAIT", title: "Data needed", plan: null, checks: [], indicators: study ?? null, asOf };
  if (series.status !== "ready") return { ...empty, title: candle ? "Close data is stale" : "Price feed unavailable", reason: series.issue };
  if (!study?.ema50 || study.rsi === null || !study.atr) {
    return { ...empty, reason: "The strategy needs at least 50 valid daily closes and measurable price movement." };
  }
  const benchmarkUp = benchmark?.status === "ready" ? benchmarkTrend(benchmark, candle) : null;
  const technical = technicalAction(candle, study, benchmarkUp);
  const bullish = candle.close > study.ema20 && study.ema20 > study.ema50;
  const rsiInRange = study.rsi >= 52 && study.rsi <= 72;
  const atrPercent = study.atr / candle.close * 100;
  const checks = [
    { name: "Price trend", ok: bullish, value: bullish ? "Close > EMA 20 > EMA 50" : "Trend alignment is weak" },
    { name: "Momentum", ok: rsiInRange, value: `RSI 14 · ${study.rsi.toFixed(1)}` },
    { name: "Relative volume", ok: study.volumeRatio >= 1.08, value: study.volumeRatio === null ? "Volume unavailable" : `${study.volumeRatio.toFixed(2)}× 20-day average` },
    { name: "Volatility", ok: atrPercent <= 9, value: `ATR 14 · ${atrPercent.toFixed(2)}% of close` },
    { name: benchmarkName, ok: benchmarkUp, value: benchmarkUp === null ? "Benchmark unavailable for this close" : benchmarkUp ? "Above its 50-day EMA" : "Below its 50-day EMA" },
    { name: "News check", ok: news.status !== "ready" ? null : !riskHeadline, value: news.status !== "ready"
      ? "Headline search unavailable" : riskHeadline ? "Risk headline flagged" : news.items.length ? `${news.items.length} recent headlines scanned` : "Search returned no recent headlines" },
  ];
  const common = { ...empty, checks, indicators: study };
  if (technical === "SELL") {
    return { ...common, action: "SELL", title: "Exit signal", reason: "Price closed below its 20-day trend with weak momentum or a bearish trend. Applies to an existing long position." };
  }
  if (technical === "BUY" && news.status === "ready" && !riskHeadline) {
    return {
      ...common, action: "BUY", title: "Long setup qualified",
      reason: "Trend, momentum and volume agree. The benchmark confirms the trend and the headline search found no matching risk phrase.",
      plan: { reference: candle.close, stop: candle.close - RULES.stopAtr * study.atr, target: candle.close + RULES.targetAtr * study.atr, atr: study.atr },
    };
  }
  const reason = technical === "BUY"
    ? riskHeadline ? "A recent company headline matched a risk phrase. Open the linked article before reassessing." : "The headline search must be available before a new buy qualifies."
    : "The entry rules need aligned trend, momentum, volume, volatility and benchmark confirmation.";
  return { ...common, title: "Wait for confirmation", reason };
}

export function sizeFor({ cash, equity, entry, atr, fractional }) {
  const stop = entry - RULES.stopAtr * atr;
  if (!(cash > 0 && equity > 0 && stop > 0 && atr > 0)) return 0;
  const cost = entry * (1 + RULES.fee);
  const riskPerUnit = cost - stop * (1 - RULES.slippage) * (1 - RULES.fee);
  const units = Math.min(cash / cost, equity * RULES.allocation / cost, equity * RULES.risk / riskPerUnit);
  const precision = fractional ? 1_000_000 : 1;
  return Math.floor(units * precision) / precision;
}

export function buyAt(instrument, plan, candle, cash, equity = cash) {
  if (Math.abs(candle.open - plan.reference) > RULES.maxGapAtr * plan.atr) return null;
  const entry = candle.open * (1 + RULES.slippage);
  const qty = sizeFor({ cash, equity, entry, atr: plan.atr, fractional: instrument.continuous });
  if (!qty) return null;
  return {
    symbol: instrument.symbol, currency: instrument.currency, qty, entry,
    cost: qty * entry * (1 + RULES.fee),
    stop: entry - RULES.stopAtr * plan.atr, target: entry + RULES.targetAtr * plan.atr,
    date: candle.date, at: candle.openAt,
  };
}

export function sellAt(position, price) {
  const fill = price * (1 - RULES.slippage);
  const proceeds = position.qty * fill * (1 - RULES.fee);
  return { fill, proceeds, pnl: proceeds - position.cost };
}

export function priceExit(position, candle, atOpen = false) {
  if (candle.open <= position.stop || candle.open >= position.target) {
    return { price: candle.open, reason: candle.open <= position.stop ? "Stop gap" : "Target gap" };
  }
  if (atOpen) return null;
  if (candle.low <= position.stop) return { price: position.stop, reason: "Stop" };
  if (candle.high >= position.target) return { price: position.target, reason: "Target" };
  return null;
}

export function backtest(series, benchmark, instrument, capital, days = 365) {
  const { candles, studies } = series;
  const last = candles.at(-1);
  const firstBenchmark = benchmark?.studies.findIndex((study) => study.ema50 !== null) ?? -1;
  if (!last || candles.length < 80 || firstBenchmark < 0) return null;
  const start = Math.max(last.closeAt - days * DAY, benchmark.candles[firstBenchmark].closeAt);
  const firstEligible = candles.findIndex((bar) => bar.closeAt >= start);
  if (firstEligible < 0 || candles.length - firstEligible < 25) return null;
  const first = Math.max(50, firstEligible);
  const curve = [];
  let cash = capital, position = null, pending = null, peak = capital, drawdown = 0, closed = 0, wins = 0;
  for (let index = first; index < candles.length; index++) {
    const candle = candles[index];
    if (pending?.action === "BUY" && !position) {
      position = buyAt(instrument, pending, candle, cash);
      if (position) cash -= position.cost;
    }
    if (position) {
      const exit = priceExit(position, candle, true) ?? (pending?.action === "SELL" ? { price: candle.open } : priceExit(position, candle));
      if (exit) {
        const sale = sellAt(position, exit.price);
        cash += sale.proceeds;
        closed++;
        if (sale.pnl > 0) wins++;
        position = null;
      }
    }
    const equity = cash + (position ? sellAt(position, candle.close).proceeds : 0);
    curve.push({ date: candle.date, value: equity });
    peak = Math.max(peak, equity);
    drawdown = Math.max(drawdown, (peak - equity) / peak);
    const study = studies[index];
    const action = technicalAction(candle, study, benchmarkTrend(benchmark, candle));
    pending = { action, atr: study.atr, reference: candle.close };
  }
  const holdRatio = last.close * (1 - RULES.slippage) * (1 - RULES.fee)
    / (candles[first].open * (1 + RULES.slippage) * (1 + RULES.fee));
  return {
    from: candles[first].date, to: last.date, returnPct: (curve.at(-1).value / capital - 1) * 100,
    drawdownPct: drawdown * 100, holdPct: (holdRatio - 1) * 100,
    closed, winRate: closed ? wins / closed * 100 : null, curve,
  };
}
