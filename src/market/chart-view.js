export const clamp = (value, lower, upper) => Math.min(upper, Math.max(lower, value));
export const minVisible = (total) => Math.min(8, total);

export function chartWindow(bars, view, defaultCount) {
  if (!bars.length) return { start: 0, end: 0, count: 0, follows: true };
  const count = clamp(view?.count ?? defaultCount, minVisible(bars.length), bars.length);
  const follows = view?.rightAt == null;
  const right = follows ? bars.length - 1 : bars.findLastIndex((bar) => bar.openAt <= view.rightAt);
  const end = clamp(right + 1, count, bars.length);
  return { start: end - count, end, count, follows };
}

function atStart(bars, count, requestedStart) {
  const end = count + clamp(requestedStart, 0, bars.length - count);
  return { count, rightAt: end < bars.length ? bars[end - 1]?.openAt : null };
}

export function zoomWindow(bars, view, defaultCount, factor, focus) {
  const window = chartWindow(bars, view, defaultCount);
  const count = clamp(Math.round(window.count * factor), minVisible(bars.length), bars.length);
  if (count === window.count) return view;
  const start = Math.round(window.start + (window.count - count) * clamp(focus, 0, 1));
  return atStart(bars, count, start);
}

export function panWindow(bars, view, defaultCount, shift) {
  const window = chartWindow(bars, view, defaultCount);
  if (!shift) return view;
  return atStart(bars, window.count, window.start + shift);
}
