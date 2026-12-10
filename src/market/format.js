export const DEFAULT_SYMBOL = "RELIANCE.NS";

export function number(value, digits = 2) {
  return Number.isFinite(value) ? value.toLocaleString("en-IN", {
    maximumFractionDigits: digits, minimumFractionDigits: digits,
  }) : "—";
}

const prefixes = { INR: "₹", USD: "$", EUR: "€", GBP: "£", CAD: "CA$", AUD: "A$", HKD: "HK$", JPY: "¥", KRW: "₩" };

export function money(value, currency, digits = Math.abs(value) > 0 && Math.abs(value) < 1 ? 5 : 2) {
  if (!Number.isFinite(value)) return "—";
  const prefix = prefixes[currency] ?? "";
  const suffix = currency === "GBp" ? "p" : "";
  return `${value < 0 ? "−" : ""}${prefix}${number(Math.abs(value), digits)}${suffix}`;
}

export function percent(value) {
  return Number.isFinite(value) ? `${value > 0 ? "+" : value < 0 ? "−" : ""}${number(Math.abs(value))}%` : "—";
}

export function tone(value) {
  return value > 0 ? "up" : value < 0 ? "down" : "muted";
}

const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const liveDateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const clockFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Kolkata" });
const tradeFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata",
});
export const shortDate = (value) => value ? dayFormat.format(new Date(value)) : "—";
export const fullDate = (value) => value ? dateFormat.format(new Date(value)) : "—";
export const timestamp = (value) => value ? `${timeFormat.format(new Date(value))} IST` : "—";
export const chartDay = (time) => liveDateFormat.format(time);
export const chartClock = (time) => clockFormat.format(time);
export const tradeTimestamp = (time) => time ? `${tradeFormat.format(time)} IST` : "—";

export function tickerOf(symbol) {
  return symbol.replace(/\.NS$|-USD$/g, "");
}

export async function api(path, options) {
  const response = await fetch(path, options);
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Start Axiom with the local server to load market data.");
  }
  const body = await response.json();
  if (!response.ok) {
    const error = new Error(body.error ?? "The local server could not complete the request.");
    error.status = response.status;
    throw error;
  }
  return body;
}
