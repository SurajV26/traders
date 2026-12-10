import { DAY } from "./calendar.js";
import { requestFeed, SOURCES } from "./feeds.js";

const LOOKBACK = 3 * DAY;
const NEWS_CACHE_TIME = 5 * 60_000;
const RISK_TERMS = /\b(profit warning|fraud|bankruptcy|insolvency|trading halt|regulatory probe|regulatory investigation|credit downgrade|exchange hack|withdrawals suspended|withdrawal freeze|accounting scandal)\b/i;

function decode(value = "") {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (all, entity) => {
      if (entity.startsWith("#")) {
        const code = entity[1].toLowerCase() === "x" ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
        return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
      }
      return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }[entity.toLowerCase()];
    }).trim();
}

function itemField(item, tag) {
  return decode(item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"))?.[1]);
}

function gdeltTime(value) {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
  return match ? Date.parse(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`) : NaN;
}

function normalizeArticles(items, now) {
  const seen = new Set();
  return items.sort((a, b) => b.time - a.time).flatMap(({ title, url, outlet, time, region }) => {
    const key = title?.toLowerCase().replace(/\W/g, "");
    if (!key || seen.has(key) || !Number.isFinite(time) || time > now + 60_000 || now - time > LOOKBACK) return [];
    const parsed = URL.parse(url);
    if (!parsed || !["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) return [];
    seen.add(key);
    return [{ title: title.slice(0, 300), url: parsed.href, outlet: outlet || parsed.hostname, region, at: new Date(time).toISOString() }];
  }).slice(0, 16);
}

async function rssNews(fetcher, url, source, now) {
  const response = await requestFeed(fetcher, url, { Accept: "application/rss+xml" });
  const xml = await response.text();
  if (!/<rss[\s>]/i.test(xml) || !/<\/channel>/i.test(xml)) throw new Error("Invalid RSS");
  const rows = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(([, item]) => {
    const outlet = itemField(item, "source") || (source === SOURCES.cnbc ? "CNBC" : "");
    const title = itemField(item, "title");
    const suffix = ` - ${outlet}`;
    return {
      title: outlet && title.endsWith(suffix) ? title.slice(0, -suffix.length) : title,
      url: itemField(item, "link"), outlet, time: Date.parse(itemField(item, "pubDate")),
    };
  });
  return { status: "ready", source, items: normalizeArticles(rows, now) };
}

async function googleNews(fetcher, instrument, now) {
  const country = instrument?.market === "India" ? "IN" : "US";
  const terms = instrument?.query ?? instrument?.aliases.map((alias) => `"${alias}"`).join(" OR ") ?? '"stock market"';
  const url = new URL("https://news.google.com/rss/search");
  url.search = new URLSearchParams({ q: `${terms} when:3d`, hl: `en-${country}`, gl: country, ceid: `${country}:en` });
  return rssNews(fetcher, url, SOURCES.google, now);
}

async function globalNews(fetcher, now) {
  let gdelt;
  try {
    const url = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
    url.search = new URLSearchParams({
      query: '("stock markets" OR "oil prices" OR "central banks")', mode: "ArtList",
      format: "json", maxrecords: "25", timespan: "3d", sort: "DateDesc",
    });
    const response = await requestFeed(fetcher, url, { Accept: "application/json" });
    const data = await response.json();
    if (!Array.isArray(data.articles)) throw new Error("Invalid GDELT articles");
    const rows = data.articles.map(({ title, url, domain, seendate, sourcecountry }) => ({
      title, url, outlet: domain, time: gdeltTime(seendate), region: sourcecountry,
    }));
    gdelt = { status: "ready", source: SOURCES.gdelt, items: normalizeArticles(rows, now) };
    if (gdelt.items.length) return gdelt;
  } catch {
    // Public search endpoints may be rate-limited independently.
  }
  const fallback = await Promise.allSettled([
    googleNews(fetcher, null, now),
    rssNews(fetcher, new URL("https://www.cnbc.com/id/100727362/device/rss/rss.html"), SOURCES.cnbc, now),
  ]);
  const results = fallback.flatMap((item) => item.status === "fulfilled" ? [item.value] : []);
  const usable = results.find((result) => result.items.length) ?? gdelt ?? results[0];
  if (!usable) throw new Error("Global headlines unavailable");
  return usable;
}

export function headlineRisk(items, instrument) {
  return items.find(({ title }) => RISK_TERMS.test(title)
    && instrument.aliases.some((alias) => title.toLowerCase().includes(alias.toLowerCase())));
}

export function createNewsLoader(fetcher = fetch) {
  const cache = new Map();
  const pending = new Map();
  async function refresh(instrument, now, old) {
    let result;
    try {
      result = await (instrument ? googleNews(fetcher, instrument, now) : globalNews(fetcher, now));
    } catch {
      result = {
        status: "unavailable", source: old?.source ?? (instrument ? SOURCES.google : SOURCES.gdelt),
        items: old?.items.filter((item) => now - Date.parse(item.at) < LOOKBACK) ?? [],
      };
    }
    return { ...result, checkedAt: now };
  }
  return (instrument, now) => {
    const key = instrument?.symbol ?? "global";
    const old = cache.get(key);
    if (old && now - old.checkedAt < NEWS_CACHE_TIME) return Promise.resolve(old);
    const existing = pending.get(key);
    if (existing) return existing;
    const request = refresh(instrument, now, old).then((result) => {
      cache.set(key, result);
      return result;
    }).finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  };
}
