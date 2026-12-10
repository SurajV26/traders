# Axiom Market Desk

A local market dashboard with a live candlestick chart, a market map and an AI market agent.

## Start on Windows

Use Node.js 22.13 or newer. Run `npm.cmd ci` if dependencies aren't installed.

```powershell
cd D:\trading
npm.cmd start
```

Open the local address printed by Vite. The first visit creates one local owner login. Choose a username and a password of at least 12 characters. Subsequent visits require that login. Password hashes and sessions are stored in `.axiom/auth.sqlite`. The dashboard binds to the local computer.

## Market data and model

- Find a market lists selected stocks and ETFs from India, North America, Europe and Asia-Pacific, plus crypto, indices, currency pairs and commodity futures. Search by name or ticker. Only the visible page of quotes is refreshed. Index, currency and futures charts are for price tracking.
- Live charts use five-minute candles. The selected asset updates about every 15 seconds during regular equity trading hours and around the clock for crypto. Visible market quotes refresh once a minute. Data source and trade timestamps identify delayed, stale and closed feeds.
- The Trade plan beside the chart shows BUY, SELL or WAIT for the selected asset, with the reason and what to check next. A BUY plan includes reference entry, loss and profit levels and a review time. The review is due within one hour of the signal or five minutes before the scheduled market close, whichever comes first. A tracked buy stays in this browser and is checked while its chart is open. The first observed exit or review alert stays visible until tracking is stopped. Loss and profit levels are price checks. Broker order prices can differ.
- Ask the agent a question about an asset or use commands such as **Show BTC daily** and **Reliance live chart**. The agent can select the asset and chart timeframe. Use the mouse wheel, **+**, **−**, or pinch to zoom. Drag to pan and select **Latest** to follow new candles.
- The Qwen3 0.6B model runs locally with `llama.cpp`. The Windows CPU runtime is installed in `.axiom/ai/runtime` and the Q8 model in `.axiom/ai/model.gguf`. The agent displays a data brief during model initialization or unavailability. Chart data and headline searches require internet access. [Qwen model](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF) · [Windows CPU runtime](https://github.com/ggml-org/llama.cpp/releases/tag/b13132)
- Market prices use Yahoo Finance and Coinbase Exchange. GDELT, Google News and CNBC supply headline search or fallback results. An eligible Groww market-data subscription and a token in `.env.local` as `GROWW_ACCESS_TOKEN` enable the optional NSE data adapter. [Yahoo coverage](https://help.yahoo.com/kb/SLN2310.html) · [Coinbase candles](https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles) · [Groww documentation](https://groww.in/trade-api/docs/curl)
- Signals describe market conditions and carry uncertainty. [SEBI investor guidance](https://investor.sebi.gov.in/investment-thingsbeforeinv.html)

## Local API contract

The dashboard serves non-cacheable JSON on its loopback address. Requests for market data or agent tools require the session cookie. Sign-in and initial setup accept JSON with `username` and `password`. Errors contain an `error` string.

| Request | Result |
| --- | --- |
| `GET /api/auth/session` | Whether the caller is signed in, whether first-time setup is available, and the authenticated username. |
| `POST /api/auth/setup` | Creates the owner and a session once. Returns 409 when setup is already complete. |
| `POST /api/auth/login` | Verifies the owner password and sets a session cookie. Returns 401 for invalid credentials and 429 when attempts are throttled. |
| `POST /api/auth/logout` | Revokes the current session and clears the cookie. |
| `GET /api/market` | Cached daily market context and global benchmarks. |
| `GET /api/instruments` | Searchable market groups and ticker metadata without upstream quote requests. |
| `GET /api/analysis?symbol=RELIANCE.NS` | Completed daily candles and the daily signal evidence. |
| `GET /api/intraday?symbol=RELIANCE.NS` | Five-minute candles, last price and source timestamp, freshness, scheduled session close as epoch milliseconds when known, and refresh time. |
| `GET /api/heatmap?symbols=RELIANCE.NS,AAPL` | Price changes and freshness for up to 12 unique directory symbols in the requested order. Omit `symbols` for the original watchlist. |
| `GET /api/agent?symbol=RELIANCE.NS` | Current price, check time and trade conditions, with a cached local-model summary when available. A BUY setup includes `plan.entry`, `plan.stop`, `plan.target` and a `plan.reviewAt` timestamp in epoch milliseconds. |
| `POST /api/agent/ask` | Answers an authenticated caller's `question` about the specified `symbol` and may suggest a supported chart change. |

Unknown symbols return 404. An empty, duplicate or oversized map selection returns 400. Demo analysis uses the original watchlist. Protected endpoints return 401 without a valid session. POST requests are same-origin. Credentials and chat text stay on the local computer.

## Verification

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

The Node tests simulate price and news providers and check the local session, protected routes, feed outages, chart zoom and agent decisions.
