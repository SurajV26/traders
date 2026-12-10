import { useCallback, useState } from "react";

import CandleChart from "../components/charts/CandleChart";

import NewsCard from "../components/cards/NewsCard";
import SMCCard from "../components/cards/SMCCard";
import SRPanel from "../components/cards/SRPanel";
import WhaleCard from "../components/cards/WhaleCard";

import Badge from "../components/ui/Badge";
import LiveDot from "../components/ui/LiveDot";
import SectionHeader from "../components/ui/SectionHeader";
import StatCard from "../components/ui/StatCard";

import newsData from "../data/newsData";
import smcSignals from "../data/smcSignals";
import supportResData from "../data/supportResData";
import whaleAlerts from "../data/whaleAlerts";

import { C } from "../utils/constants";
import { genCandles } from "../utils/genCandles";

import { fetchAIAnalysis } from "../services/aiService";

function CryptoDashboard({ prices }) {
  const [activeTab, setActiveTab] =
    useState("overview");

  const [selectedCoin, setSelectedCoin] =
    useState("BTC");

  const [newsItems, setNewsItems] =
    useState(newsData);

  const [analyzingId, setAnalyzingId] =
    useState(null);

  const [aiSummary, setAiSummary] =
    useState(null);

  const [summaryLoading, setSummaryLoading] =
    useState(false);

  const [alertsActive, setAlertsActive] =
    useState(false);

  const [alertMsg, setAlertMsg] =
    useState("");

  // CHART DATA
  const [candles] = useState(() => {
    const map = {};

    Object.entries(prices).forEach(
      ([symbol, data]) => {
        map[symbol] = genCandles(
          data.price * 0.96,
          data.price * 0.008,
          40
        );
      }
    );

    return map;
  });

  // TABS
  const tabs = [
    "overview",
    "news",
    "smart money",
    "support/resistance",
    "whales",
    "alerts",
  ];

  // AI ANALYSIS
  const handleAIAnalyze = useCallback(
    async (item) => {
      if (item.aiAnalysis) return;

      try {
        setAnalyzingId(item.id);

        const result = await fetchAIAnalysis(
          "Analyze this crypto news.",
          {
            headline: item.headline,
            source: item.source,
            coin: item.coin,
          }
        );

        setNewsItems((prev) =>
          prev.map((news) =>
            news.id === item.id
              ? {
                  ...news,
                  aiAnalysis:
                    result.shortTerm ||
                    result.impact ||
                    "No analysis available",
                }
              : news
          )
        );
      } catch (error) {
        console.error(error);
      } finally {
        setAnalyzingId(null);
      }
    },
    []
  );

  // MARKET SUMMARY
  const generateMarketSummary =
    useCallback(async () => {
      try {
        const cacheKey =
          "crypto_summary_" +
          new Date().getHours();

        const cached =
          sessionStorage.getItem(cacheKey);

        if (cached) {
          setAiSummary(JSON.parse(cached));
          return;
        }

        setSummaryLoading(true);

        const result =
          await fetchAIAnalysis(
            "Generate crypto market summary",
            {
              prices,
              fearGreed: 64,
              topNews: newsData
                .slice(0, 4)
                .map((news) => news.headline),
            }
          );

        setAiSummary(result);

        sessionStorage.setItem(
          cacheKey,
          JSON.stringify(result)
        );
      } catch (error) {
        console.error(error);
      } finally {
        setSummaryLoading(false);
      }
    }, [prices]);

  // ALERTS
  const triggerAlert = () => {
    setAlertsActive(true);

    const messages = [
      "BTC breakout with 240% volume increase detected",
      "ETH whale accumulation detected",
      "SOL bullish BOS confirmed",
      "Funding rate turned negative",
      "BTC touched key demand zone",
    ];

    setAlertMsg(
      messages[
        Math.floor(Math.random() * messages.length)
      ]
    );

    setTimeout(() => {
      setAlertsActive(false);
    }, 4000);
  };

  return (
    <div
      style={{
        padding: "20px",
        maxWidth: 1200,
        margin: "0 auto",
      }}
    >
      {/* ALERT */}
      {alertsActive && (
        <div
          className="anim-slide"
          style={{
            position: "fixed",
            top: 70,
            right: 20,

            zIndex: 200,

            width: 320,

            background: C.amberDim,

            border: `1px solid ${C.amber}55`,

            borderRadius: 12,

            padding: "14px 16px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
            }}
          >
            <span style={{ fontSize: 18 }}>
              ⚡
            </span>

            <div style={{ flex: 1 }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: C.amber,
                  marginBottom: 4,
                }}
              >
                MOVEMENT ALERT
              </div>

              <div
                style={{
                  fontSize: 12,
                  color: C.text,
                  lineHeight: 1.5,
                }}
              >
                {alertMsg}
              </div>
            </div>

            <button
              className="btn"
              onClick={() =>
                setAlertsActive(false)
              }
              style={{
                color: C.textMuted,
                fontSize: 14,
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* COIN SELECTOR */}
      <div
        style={{
          display: "flex",
          gap: 10,
          overflowX: "auto",

          marginBottom: 20,
          paddingBottom: 4,
        }}
      >
        {Object.entries(prices).map(
          ([symbol, data]) => (
            <button
              key={symbol}
              className="btn"
              onClick={() =>
                setSelectedCoin(symbol)
              }
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,

                padding: "10px 14px",

                background:
                  selectedCoin === symbol
                    ? C.cyanDim
                    : C.card,

                border: `1px solid ${
                  selectedCoin === symbol
                    ? C.cyan
                    : C.border
                }`,

                borderRadius: 10,

                flexShrink: 0,
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 800,

                    color:
                      selectedCoin === symbol
                        ? C.cyan
                        : C.text,
                  }}
                >
                  {symbol}
                </div>

                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: C.textMuted,
                  }}
                >
                  $
                  {data.price.toLocaleString()}
                </div>
              </div>

              <div
                className="mono"
                style={{
                  fontSize: 11,
                  color:
                    data.change >= 0
                      ? C.green
                      : C.red,
                }}
              >
                {data.change >= 0 ? "+" : ""}
                {data.change}%
              </div>
            </button>
          )
        )}

        <button
          className="btn"
          onClick={triggerAlert}
          style={{
            marginLeft: "auto",

            padding: "10px 14px",

            background: C.amberDim,

            border: `1px solid ${C.amber}44`,

            borderRadius: 10,

            color: C.amber,

            fontSize: 11,
            fontWeight: 700,

            flexShrink: 0,
          }}
        >
          ⚡ SIMULATE ALERT
        </button>
      </div>

      {/* TABS */}
      <div
        style={{
          display: "flex",
          gap: 4,

          marginBottom: 20,

          background: C.bg1,

          borderRadius: 10,

          padding: 4,

          overflowX: "auto",
        }}
      >
        {tabs.map((tab) => {
          const active =
            activeTab === tab;

          return (
            <button
              key={tab}
              className="btn"
              onClick={() =>
                setActiveTab(tab)
              }
              style={{
                padding: "7px 14px",

                borderRadius: 8,

                fontSize: 11,
                fontWeight: 700,

                textTransform: "uppercase",

                whiteSpace: "nowrap",

                color: active
                  ? C.cyan
                  : C.textMuted,

                background: active
                  ? C.cyanDim
                  : "transparent",

                border: `1px solid ${
                  active
                    ? `${C.cyan}44`
                    : "transparent"
                }`,
              }}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {activeTab === "overview" && (
        <div className="anim-slide">
          {/* CHART */}
          <div
            style={{
              background: C.card,

              border: `1px solid ${C.border}`,

              borderRadius: 12,

              padding: 16,

              marginBottom: 20,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent:
                  "space-between",

                alignItems: "center",

                marginBottom: 14,
              }}
            >
              <div>
                <span
                  className="mono"
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: C.text,
                  }}
                >
                  {selectedCoin} / USDT
                </span>

                <span
                  className="mono"
                  style={{
                    fontSize: 24,
                    fontWeight: 800,

                    color: C.cyan,

                    marginLeft: 12,
                  }}
                >
                  $
                  {prices[
                    selectedCoin
                  ]?.price.toLocaleString()}
                </span>
              </div>
            </div>

            <CandleChart
              candles={candles[selectedCoin]}
              height={220}
              srData={
                supportResData[selectedCoin]
              }
              C={C}
            />
          </div>

          {/* STATS */}
          <div
            style={{
              display: "grid",

              gridTemplateColumns:
                "repeat(auto-fit,minmax(160px,1fr))",

              gap: 12,

              marginBottom: 20,
            }}
          >
            <StatCard
              label="24H VOLUME"
              value={
                prices[selectedCoin]?.vol
              }
              color={C.cyan}
              C={C}
            />

            <StatCard
              label="MARKET CAP"
              value={`$${prices[selectedCoin]?.mcap}`}
              color={C.purple}
              C={C}
            />

            <StatCard
              label="FEAR & GREED"
              value={
                prices[selectedCoin]?.fear
              }
              color={
                prices[selectedCoin]
                  ?.fear > 55
                  ? C.green
                  : C.amber
              }
              C={C}
            />

            <StatCard
              label="TREND BIAS"
              value={
                supportResData[selectedCoin]
                  ?.bias
              }
              color={
                supportResData[selectedCoin]
                  ?.bias === "BULLISH"
                  ? C.green
                  : C.red
              }
              C={C}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default CryptoDashboard;