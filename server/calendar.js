export const DAY = 86_400_000;
const formatters = new Map();

export function localTime(time, zone) {
  if (!formatters.has(zone)) {
    formatters.set(zone, new Intl.DateTimeFormat("sv-SE", {
      timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }));
  }
  const [date, clock] = formatters.get(zone).format(time).split(" ");
  return { date, clock };
}

export function shiftDate(date, days) {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

export function weekday(date) {
  const day = new Date(date).getUTCDay();
  return day !== 0 && day !== 6;
}

export function validOhlc(open, high, low, close) {
  return [open, high, low, close].every((value) => Number.isFinite(value) && value > 0)
    && low <= Math.min(open, close) && high >= Math.max(open, close);
}

function timeAt(date, clock, zone) {
  const utcGuess = Date.parse(`${date}T${clock}:00Z`);
  const local = localTime(utcGuess, zone);
  const offset = Date.parse(`${local.date}T${local.clock}:00Z`) - utcGuess;
  return utcGuess - offset;
}

export function session(instrument, date) {
  const { continuous, zone, open, close } = instrument;
  return {
    openAt: timeAt(date, open, zone),
    closeAt: timeAt(continuous ? shiftDate(date, 1) : date, close, zone),
  };
}

export function nextEligibleOpen(instrument, afterDate, queuedAt) {
  let date = shiftDate(afterDate, 1);
  let open = session(instrument, date).openAt;
  while (open < queuedAt || (!instrument.continuous && !weekday(date))) {
    date = shiftDate(date, 1);
    open = session(instrument, date).openAt;
  }
  return open;
}

export function expectedDate(instrument, now, regularEnd) {
  let { date } = localTime(now, instrument.zone);
  const end = regularEnd ?? session(instrument, date).closeAt;
  if (instrument.continuous || now < end + 15 * 60_000) date = shiftDate(date, -1);
  while (!instrument.continuous && !weekday(date)) date = shiftDate(date, -1);
  return date;
}

export function normalizeCandles(rows, instrument, now, regularEnd) {
  const today = localTime(now, instrument.zone).date;
  const dates = new Map();
  for (const [date, open, high, low, close, volume] of rows) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) continue;
    if (!validOhlc(open, high, low, close)) continue;
    const times = session(instrument, date);
    if (date === today && regularEnd) times.closeAt = regularEnd;
    const finalAt = times.closeAt + (instrument.continuous ? 0 : 15 * 60_000);
    if (finalAt > now) continue;
    dates.set(date, { date, ...times, open, high, low, close, volume: Number.isFinite(volume) && volume >= 0 ? volume : null });
  }
  return [...dates.values()].sort((a, b) => a.openAt - b.openAt);
}
