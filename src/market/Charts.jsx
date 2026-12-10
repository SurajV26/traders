import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import { chartClock, chartDay, money, number, shortDate } from "./format.js";
import { chartWindow, clamp, minVisible, panWindow, zoomWindow } from "./chart-view.js";

const COLORS = { green: "#60dca8", red: "#f78182", amber: "#e5af68", mint: "#92d5c5", text: "#8faaa0", grid: "#263730" };
const DAY = 86_400_000;

export function Sparkline({ values, rising = true, width = 62, height = 27 }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (values.length < 2) return;
    const min = Math.min(...values);
    const span = Math.max(...values) - min || 1;
    const points = values.map((value, i) => [1 + (width - 2) * i / (values.length - 1), height - 3 - (height - 6) * (value - min) / span]);
    const color = rising ? COLORS.green : COLORS.red;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, `${color}3a`);
    gradient.addColorStop(1, `${color}00`);
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.lineTo(width - 1, height);
    ctx.lineTo(1, height);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
  }, [values, width, height, rising]);
  return <canvas ref={canvasRef} width={width * 2} height={height * 2} style={{ width, height }} aria-hidden="true" />;
}

function chartLayout(width, height, count) {
  const left = 10;
  const right = Math.max(left + 1, width - (width < 460 ? 65 : 82));
  const top = 12;
  const volumeBottom = height - 27;
  const priceBottom = volumeBottom - 38;
  return { left, right, top, priceBottom, volumeBottom, step: (right - left) / count };
}

function paintChart(canvas, dims, bars, currency, selected, live, lastPrice, digits) {
  const { width, height } = dims;
  const { left, right, top, priceBottom, volumeBottom, step } = chartLayout(width, height, bars.length);
  const ctx = canvas.getContext("2d");
  const dpi = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpi);
  canvas.height = Math.round(height * dpi);
  ctx.scale(dpi, dpi);
  const allValues = bars.flatMap((bar) => [bar.low, bar.high, bar.ema20, bar.ema50].filter(Number.isFinite));
  if (Number.isFinite(lastPrice)) allValues.push(lastPrice);
  const span = Math.max(...allValues) - Math.min(...allValues) || allValues[0] * 0.04;
  const min = Math.min(...allValues) - span * 0.09;
  const max = Math.max(...allValues) + span * 0.09;
  const axisDigits = digits ?? (max < 1 ? 5 : max < 200 ? 2 : 0);
  const maxVolume = Math.max(...bars.map((bar) => bar.volume ?? 0), 1);
  const x = (index) => left + (index + 0.5) * step;
  const y = (value) => top + (priceBottom - top) * (max - value) / (max - min);
  const drawLine = (x1, y1, x2, y2, color, lineWidth = 1) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  };
  ctx.font = "10px 'IBM Plex Mono', Consolas, monospace";
  ctx.textBaseline = "middle";
  for (let tick = 0; tick <= 4; tick++) {
    const price = min + tick * (max - min) / 4;
    const lineY = y(price);
    drawLine(left, lineY, right, lineY, COLORS.grid);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(number(price, axisDigits), right + 9, lineY, width - right - 10);
  }
  drawLine(left, volumeBottom, right, volumeBottom, COLORS.grid);
  const ticks = width > 520 ? 5 : 3;
  let priorDay;
  let priorIndex = -1;
  for (let tick = 0; tick <= ticks; tick++) {
    const index = Math.round(tick * (bars.length - 1) / ticks);
    if (index === priorIndex) continue;
    priorIndex = index;
    const tickX = Math.min(right - 20, Math.max(left + 20, x(index)));
    if (tick > 0 && tick < ticks) drawLine(tickX, top, tickX, volumeBottom, `${COLORS.grid}9b`);
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = "center";
    if (live) {
      const time = bars[index].openAt;
      const day = chartDay(time);
      ctx.fillText(priorDay && day !== priorDay ? `${day} ${chartClock(time)}` : chartClock(time), tickX, height - 11, width < 460 ? 52 : 80);
      priorDay = day;
    } else {
      ctx.fillText(shortDate(bars[index].date), tickX, height - 11);
    }
  }
  ctx.textAlign = "start";
  const body = Math.min(12, Math.max(1, step * 0.59));
  bars.forEach((bar, index) => {
    const color = bar.close >= bar.open ? COLORS.green : COLORS.red;
    const px = x(index);
    drawLine(px, y(bar.high), px, y(bar.low), `${color}d9`);
    ctx.fillStyle = color;
    ctx.fillRect(px - body / 2, y(Math.max(bar.open, bar.close)), body, Math.max(1, Math.abs(y(bar.open) - y(bar.close))));
    const volume = 25 * (bar.volume ?? 0) / maxVolume;
    ctx.fillStyle = `${color}55`;
    ctx.fillRect(px - body / 2, volumeBottom - volume, body, volume);
  });
  for (const [key, color] of [["ema20", COLORS.mint], ["ema50", COLORS.amber]]) {
    ctx.beginPath();
    let started = false;
    bars.forEach((bar, index) => {
      if (!Number.isFinite(bar[key])) return;
      if (started) ctx.lineTo(x(index), y(bar[key]));
      else ctx.moveTo(x(index), y(bar[key]));
      started = true;
    });
    ctx.strokeStyle = `${color}c9`;
    ctx.lineWidth = 1.45;
    ctx.stroke();
  }
  const reference = selected === null ? lastPrice ?? bars.at(-1).close : bars[selected].close;
  const referenceY = y(reference);
  ctx.setLineDash([4, 4]);
  drawLine(left, referenceY, right, referenceY, "#83c7a899");
  if (selected !== null) drawLine(x(selected), top, x(selected), volumeBottom, "#83c7a888");
  ctx.setLineDash([]);
  ctx.fillStyle = "#305945";
  ctx.fillRect(right + 2, referenceY - 9, width - right - 4, 18);
  ctx.fillStyle = "#d8f3e5";
  ctx.fillText(money(reference, currency, reference < 1_000_000 ? digits : 0), right + 7, referenceY, width - right - 12);
}

export function PriceChart({ candles, currency, days = 92, live = false, lastPrice = null, digits }) {
  const frameRef = useRef(null);
  const canvasRef = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const [dims, setDims] = useState(null);
  const [cursorAt, setCursor] = useState(null);
  const [view, setView] = useState(null);
  const defaultCount = useMemo(() => {
    if (live) return 78;
    const end = candles.at(-1)?.closeAt;
    return candles.filter((bar) => bar.closeAt > end - days * DAY).length;
  }, [candles, days, live]);
  const visible = chartWindow(candles, view, defaultCount);
  const bars = useMemo(() => candles.slice(visible.start, visible.end), [candles, visible.start, visible.end]);
  const cursorIndex = cursorAt === null ? -1 : bars.findIndex((bar) => bar.openAt === cursorAt);
  const selected = cursorIndex < 0 ? null : cursorIndex;

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setDims({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (dims?.width && bars.length) paintChart(canvasRef.current, dims, bars, currency, selected, live, visible.follows ? lastPrice : null, digits);
  }, [bars, currency, dims, selected, live, lastPrice, visible.follows, digits]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!dims || !candles.length) return;
    function wheel(event) {
      if (event.deltaY === 0) return;
      event.preventDefault();
      const { left, right } = chartLayout(dims.width, dims.height, candles.length);
      const focus = (event.clientX - canvas.getBoundingClientRect().left - left) / (right - left);
      const ratio = event.deltaY < 0 ? 0.82 : 1.22;
      setView((current) => zoomWindow(candles, current, defaultCount, ratio, focus));
      setCursor(null);
    }
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => canvas.removeEventListener("wheel", wheel);
  }, [candles, defaultCount, dims]);

  function zoom(ratio) {
    setView((current) => zoomWindow(candles, current, defaultCount, ratio, visible.follows ? 1 : 0.5));
    setCursor(null);
  }

  function latest() {
    setView(null);
    setCursor(null);
  }

  function recordGesture() {
    const [first, second] = pointers.current.values();
    if (!first || !dims || !visible.count) {
      gesture.current = null;
      return;
    }
    const { left, right, step } = chartLayout(dims.width, dims.height, visible.count);
    const gutter = canvasRef.current.getBoundingClientRect().left + left;
    gesture.current = {
      x: first.x, step,
      view: { count: visible.count, rightAt: candles[visible.end - 1].openAt },
      baseView: view,
      distance: second ? Math.hypot(second.x - first.x, second.y - first.y) : 0,
      focus: second ? ((first.x + second.x) / 2 - gutter) / (right - left) : 0.5,
    };
  }

  function pointerDown(event) {
    if (event.button !== 0 || pointers.current.size >= 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    recordGesture();
  }

  function pointerMove(event) {
    if (!dims || !bars.length) return;
    const tracked = pointers.current.has(event.pointerId);
    const start = gesture.current;
    if (tracked && start) {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const [first, second] = pointers.current.values();
      if (second && start.distance) {
        const distance = Math.hypot(second.x - first.x, second.y - first.y);
        if (distance) {
          const zoomed = zoomWindow(candles, start.view, defaultCount, start.distance / distance, start.focus);
          setView(zoomed === start.view ? start.baseView : zoomed);
        }
      } else if (Math.abs(first.x - start.x) >= 3) {
        const shift = Math.round((start.x - first.x) / start.step);
        setView(shift ? panWindow(candles, start.view, defaultCount, shift) : start.baseView);
      } else {
        return;
      }
      setCursor(null);
      return;
    }
    const { left, step } = chartLayout(dims.width, dims.height, bars.length);
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const index = clamp(Math.floor((x - left) / step), 0, bars.length - 1);
    setCursor(bars[index].openAt);
  }

  function pointerEnd(event) {
    if (pointers.current.delete(event.pointerId)) recordGesture();
  }

  function navigate(event) {
    switch (event.key) {
      case "+":
      case "=": zoom(0.78); break;
      case "-": zoom(1.29); break;
      case "Home": latest(); break;
      case "ArrowLeft":
      case "ArrowRight": {
        const change = event.key === "ArrowLeft" ? -1 : 1;
        if (event.shiftKey) {
          setView((current) => panWindow(candles, current, defaultCount, change * Math.max(1, Math.round(visible.count / 5))));
          setCursor(null);
        } else {
          const index = clamp((selected ?? bars.length - 1) + change, 0, bars.length - 1);
          if (bars[index]) setCursor(bars[index].openAt);
        }
        break;
      }
      default: return;
    }
    event.preventDefault();
  }
  const bar = bars[selected ?? bars.length - 1];
  const readoutDigits = digits ?? (bar?.close < 1 ? 5 : 2);
  return (
    <>
      <div className="chart-key">
        {live ? <span>5 min · IST</span> : <><span><i className="ema20" />EMA 20</span><span><i className="ema50" />EMA 50</span></>}
        <span><i className="volume" />Volume</span>
        {bar && <span className="chart-readout">{live ? `${chartDay(bar.openAt)} ${chartClock(bar.openAt)}` : shortDate(bar.date)}
          <b>O</b> {number(bar.open, readoutDigits)} <b>H</b> {number(bar.high, readoutDigits)} <b>L</b> {number(bar.low, readoutDigits)} <b>C</b> {number(bar.close, readoutDigits)}</span>}
      </div>
      <div className="chart-frame" ref={frameRef}>
        <canvas ref={canvasRef} tabIndex={0}
          aria-label={`${live ? "Intraday" : "Daily"} candlestick chart. Plus and minus zoom, Shift with arrow keys pans, and Home returns to latest.`}
          onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd}
          onLostPointerCapture={pointerEnd} onPointerLeave={() => setCursor(null)} onKeyDown={navigate} onBlur={() => setCursor(null)} />
      </div>
      <div className="chart-footer">
        <span className="chart-window-count">{visible.count} candles{!visible.follows && " · Viewing history"}</span>
        <div className="segmented chart-zoom" aria-label="Chart zoom">
          <button type="button" aria-label="Zoom out" title="Zoom out" disabled={visible.count >= candles.length} onClick={() => zoom(1.29)}><Icon name="minus" size={15} /></button>
          <button type="button" aria-label="Zoom in" title="Zoom in" disabled={visible.count <= minVisible(candles.length)} onClick={() => zoom(0.78)}><Icon name="plus" size={15} /></button>
          <button type="button" title="Reset zoom and return to latest" onClick={latest}>Latest</button>
        </div>
      </div>
    </>
  );
}
