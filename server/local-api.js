import { resolve } from "node:path";
import { createAgent, createHeatmap } from "./agent.js";
import { openAuth } from "./auth.js";
import { createMarket, SCAN_MS } from "./market.js";
import { assets, assetInfo, directory, listedBySymbol, marketGroups } from "./instruments.js";
import { createIntraday } from "./intraday.js";
import { createLocalModel } from "./local-model.js";

const routes = {
  "/api/auth/session": ["GET"],
  "/api/auth/setup": ["POST"],
  "/api/auth/login": ["POST"],
  "/api/auth/logout": ["POST"],
  "/api/market": ["GET"],
  "/api/instruments": ["GET"],
  "/api/analysis": ["GET"],
  "/api/intraday": ["GET"],
  "/api/heatmap": ["GET"],
  "/api/agent": ["GET"],
  "/api/agent/ask": ["POST"],
  "/api/scan": ["POST"],
};
const publicRoutes = new Set(["/api/auth/session", "/api/auth/setup", "/api/auth/login"]);
const catalog = { markets: marketGroups, rows: directory.map(assetInfo) };

function send(res, status, data, cookie) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (cookie) headers["Set-Cookie"] = cookie;
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
}

function localRequest(req, mutation) {
  const host = req.headers.host ?? "";
  if (!/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(host)) return false;
  if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket?.remoteAddress)) return false;
  if (!mutation) return true;
  const scheme = req.socket.encrypted ? "https" : "http";
  return req.headers["sec-fetch-site"] !== "cross-site" && (!req.headers.origin || req.headers.origin === `${scheme}://${host}`);
}

async function readJson(req) {
  const max = 4_096;
  if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json"
    || Number(req.headers["content-length"]) > max) return null;
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= max) chunks.push(chunk);
  }
  if (size > max) return null;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}

export function localApi({ market, intraday, auth, agent, heatmap }) {
  return async (req, res, next) => {
    const url = URL.parse(req.url, "http://localhost");
    if (!url) return send(res, 400, { error: "Invalid request address." });
    const path = url.pathname;
    if (!path.startsWith("/api/")) return next();
    const method = req.method;
    if (!localRequest(req, method !== "GET")) return send(res, 403, { error: "Use the local dashboard address." });
    try {
      const header = req.headers.cookie;
      const secure = Boolean(req.socket.encrypted);
      const user = auth.session(header);
      if (!publicRoutes.has(path) && !user.authenticated) return send(res, 401, { error: "Sign in to view this dashboard." });
      const allowed = Object.hasOwn(routes, path) ? routes[path] : null;
      if (!allowed) return send(res, 404, { error: "This local endpoint does not exist." });
      if (!allowed.includes(method)) {
        res.setHeader("Allow", allowed.join(", "));
        return send(res, 405, { error: "Method not supported." });
      }
      if (path === "/api/auth/session") return send(res, 200, user);
      if (path === "/api/auth/logout") {
        const result = auth.logout(header, secure);
        return send(res, 200, result.data, result.cookie);
      }
      if (path === "/api/auth/setup" || path === "/api/auth/login") {
        const body = await readJson(req);
        const result = await auth.authenticate({ header, body, secure, setup: path.endsWith("setup") });
        return send(res, result.status, result.data ?? { error: result.error }, result.cookie);
      }
      const mode = url.searchParams.get("mode") ?? "market";
      if (!["market", "demo"].includes(mode) || (mode === "demo" && !["/api/market", "/api/analysis"].includes(path))) {
        return send(res, 400, { error: "Use market mode for this request." });
      }
      if (path === "/api/market") return send(res, 200, await market.overview(mode));
      if (path === "/api/instruments") return send(res, 200, catalog);
      if (path === "/api/scan") return send(res, 200, await market.overview("market", true));
      if (path === "/api/heatmap") {
        const symbols = url.searchParams.get("symbols")?.split(",");
        if (!symbols) return send(res, 200, await heatmap());
        if (symbols.length > 12 || symbols.some((symbol) => !symbol) || new Set(symbols).size !== symbols.length) {
          return send(res, 400, { error: "Choose between 1 and 12 different tickers." });
        }
        const selected = symbols.map((symbol) => listedBySymbol.get(symbol));
        if (selected.some((asset) => !asset)) return send(res, 404, { error: "Ticker not found in the market list." });
        return send(res, 200, await heatmap(selected));
      }

      if (path === "/api/agent/ask") {
        const body = await readJson(req);
        const question = typeof body?.question === "string" ? body.question.trim() : "";
        if (!question || question.length > 600) return send(res, 400, { error: "Enter a question of up to 600 characters." });
        const asset = listedBySymbol.get(body.symbol);
        return asset ? send(res, 200, await agent.ask(asset, question)) : send(res, 404, { error: "Ticker not found in the market list." });
      }
      const asset = listedBySymbol.get(url.searchParams.get("symbol"));
      if (!asset || (mode === "demo" && !assets.includes(asset))) return send(res, 404, { error: "Ticker not found in this market list." });
      if (path === "/api/intraday") return send(res, 200, await intraday(asset));
      if (path === "/api/agent") return send(res, 200, await agent.snapshot(asset));
      return send(res, 200, await market.analysis(asset.symbol, mode));
    } catch {
      return send(res, 503, { error: "The local dashboard is temporarily unavailable." });
    }
  };
}

export function marketPlugin({ root, growwToken, dataDir = ".axiom" }) {
  function configure(server) {
    const auth = openAuth(resolve(root, dataDir, "auth.sqlite"));
    const market = createMarket({ growwToken });
    const intraday = createIntraday({ growwToken });
    const model = createLocalModel(resolve(root, ".axiom"));
    const agent = createAgent({ market, intraday, model });
    const heatmap = createHeatmap({ market, intraday });
    server.middlewares.use(localApi({ market, intraday, auth, agent, heatmap }));
    const refresh = () => market.scan().catch(() => console.warn("Axiom could not refresh the daily market snapshot."));
    const interval = setInterval(refresh, SCAN_MS);
    interval.unref();
    server.httpServer?.once("listening", refresh);
    server.httpServer?.once("close", () => {
      clearInterval(interval);
      market.close();
      auth.close();
      model.close();
    });
  }
  return { name: "axiom-local-market-api", configureServer: configure, configurePreviewServer: configure };
}
