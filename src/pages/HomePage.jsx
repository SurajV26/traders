import { useEffect, useState } from "react";

import Badge from "../components/ui/Badge";
import LiveDot from "../components/ui/LiveDot";
import ProgressBar from "../components/ui/ProgressBar";

import { fetchAIAnalysis } from "../services/aiService";

import { C } from "../utils/constants";

function HomePage({
  setPage,
  cryptoPrices = {},
  fearGreed = 64,
}) {
  const [aiSummary, setAiSummary] =
    useState(null);

  const [summaryLoading, setSummaryLoading] =
    useState(false);

  // AI SUMMARY
  useEffect(() => {
    const generateSummary = async () => {
      try {
        const cacheKey =
          "market_summary_" +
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
              btc: cryptoPrices?.BTC,
              eth: cryptoPrices?.ETH,
              fearGreed,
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
    };

    generateSummary();
  }, [cryptoPrices, fearGreed]);

  // MARKET MOOD
  const moodColor =
    fearGreed > 60
      ? C.green
      : fearGreed > 40
      ? C.amber
      : C.red;

  const moodText =
    fearGreed > 70
      ? "EXTREME GREED"
      : fearGreed > 55
      ? "GREED"
      : fearGreed > 45
      ? "NEUTRAL"
      : fearGreed > 30
      ? "FEAR"
      : "EXTREME FEAR";

  return (
    <div
      style={{
        padding: "32px 20px",
        maxWidth: 1200,
        margin: "0 auto",
      }}
    >
      {/* HERO */}
      <div
        style={{
          textAlign: "center",
          marginBottom: 50,
        }}
      >
        {/* BADGE */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,

            padding: "6px 16px",

            background: C.cyanDim,

            border: `1px solid ${C.cyan}33`,

            borderRadius: 999,

            marginBottom: 22,

            fontSize: 11,
            fontWeight: 700,

            color: C.cyan,

            letterSpacing: "0.08em",
          }}
        >
          <LiveDot color={C.green} />
          LIVE MARKET INTELLIGENCE
        </div>

        {/* TITLE */}
        <h1
          style={{
            fontSize: 54,
            fontWeight: 900,

            lineHeight: 1.1,

            letterSpacing: "-0.04em",

            marginBottom: 16,
          }}
        >
          <span style={{ color: C.text }}>
            AI Powered
          </span>

          <br />

          <span
            style={{
              background: `linear-gradient(90deg, ${C.cyan}, ${C.purple})`,

              WebkitBackgroundClip:
                "text",

              WebkitTextFillColor:
                "transparent",
            }}
          >
            Trading Intelligence
          </span>
        </h1>

        {/* DESC */}
        <p
          style={{
            maxWidth: 720,

            margin: "0 auto 36px",

            fontSize: 15,

            color: C.textMuted,

            lineHeight: 1.8,
          }}
        >
          Smart money concepts,
          whale tracking, AI news
          analysis, support &
          resistance zones and
          real-time market insights
          for Crypto and Indian
          markets.
        </p>

        {/* MARKET STATS */}
        <div
          style={{
            display: "grid",

            gridTemplateColumns:
              "repeat(auto-fit,minmax(160px,1fr))",

            gap: 14,

            marginBottom: 42,
          }}
        >
          {/* FEAR GREED */}
          <div
            style={{
              background: C.card,

              border: `1px solid ${C.border}`,

              borderRadius: 14,

              padding: "18px 16px",
            }}
          >
            <div
              style={{
                fontSize: 11,

                color: C.textMuted,

                marginBottom: 6,

                letterSpacing: "0.05em",
              }}
            >
              FEAR & GREED
            </div>

            <div
              className="mono"
              style={{
                fontSize: 26,
                fontWeight: 800,

                color: moodColor,
              }}
            >
              {fearGreed}
            </div>

            <div
              style={{
                marginTop: 6,

                fontSize: 11,

                color: moodColor,
              }}
            >
              {moodText}
            </div>
          </div>

          {/* BTC */}
          <div
            style={{
              background: C.card,

              border: `1px solid ${C.border}`,

              borderRadius: 14,

              padding: "18px 16px",
            }}
          >
            <div
              style={{
                fontSize: 11,

                color: C.textMuted,

                marginBottom: 6,

                letterSpacing: "0.05em",
              }}
            >
              BITCOIN
            </div>

            <div
              className="mono"
              style={{
                fontSize: 22,
                fontWeight: 800,

                color: C.cyan,
              }}
            >
              $
              {cryptoPrices?.BTC?.price?.toLocaleString?.() ||
                "0"}
            </div>

            <div
              style={{
                marginTop: 6,

                fontSize: 11,

                color:
                  cryptoPrices?.BTC
                    ?.change >= 0
                    ? C.green
                    : C.red,
              }}
            >
              {cryptoPrices?.BTC
                ?.change >= 0
                ? "+"
                : ""}
              {cryptoPrices?.BTC
                ?.change || 0}
              %
            </div>
          </div>

          {/* ETH */}
          <div
            style={{
              background: C.card,

              border: `1px solid ${C.border}`,

              borderRadius: 14,

              padding: "18px 16px",
            }}
          >
            <div
              style={{
                fontSize: 11,

                color: C.textMuted,

                marginBottom: 6,

                letterSpacing: "0.05em",
              }}
            >
              ETHEREUM
            </div>

            <div
              className="mono"
              style={{
                fontSize: 22,
                fontWeight: 800,

                color: C.purple,
              }}
            >
              $
              {cryptoPrices?.ETH?.price?.toLocaleString?.() ||
                "0"}
            </div>

            <div
              style={{
                marginTop: 6,

                fontSize: 11,

                color:
                  cryptoPrices?.ETH
                    ?.change >= 0
                    ? C.green
                    : C.red,
              }}
            >
              {cryptoPrices?.ETH
                ?.change >= 0
                ? "+"
                : ""}
              {cryptoPrices?.ETH
                ?.change || 0}
              %
            </div>
          </div>

          {/* TRACKED */}
          <div
            style={{
              background: C.card,

              border: `1px solid ${C.border}`,

              borderRadius: 14,

              padding: "18px 16px",
            }}
          >
            <div
              style={{
                fontSize: 11,

                color: C.textMuted,

                marginBottom: 6,

                letterSpacing: "0.05em",
              }}
            >
              TRACKED ASSETS
            </div>

            <div
              className="mono"
              style={{
                fontSize: 26,
                fontWeight: 800,

                color: C.green,
              }}
            >
              {
                Object.keys(
                  cryptoPrices || {}
                ).length
              }
            </div>

            <div
              style={{
                marginTop: 6,

                fontSize: 11,

                color: C.textMuted,
              }}
            >
              Live monitored
            </div>
          </div>
        </div>

        {/* BUTTONS */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 14,

            flexWrap: "wrap",
          }}
        >
          {/* CRYPTO */}
          <button
            className="btn"
            onClick={() =>
              setPage("crypto")
            }
            style={{
              padding: "14px 24px",

              background: C.cyanDim,

              border: `1px solid ${C.cyan}44`,

              borderRadius: 12,

              color: C.cyan,

              fontSize: 13,
              fontWeight: 700,

              transition: "0.2s ease",
            }}
          >
            🚀 Open Crypto AI
          </button>

          {/* INDIA */}
          <button
            className="btn"
            onClick={() =>
              setPage("india")
            }
            style={{
              padding: "14px 24px",

              background: C.greenDim,

              border: `1px solid ${C.green}44`,

              borderRadius: 12,

              color: C.green,

              fontSize: 13,
              fontWeight: 700,

              transition: "0.2s ease",
            }}
          >
            🇮🇳 Open India AI
          </button>
        </div>
      </div>

      {/* FEATURES */}
      <div
        style={{
          display: "grid",

          gridTemplateColumns:
            "repeat(auto-fit,minmax(240px,1fr))",

          gap: 16,

          marginBottom: 40,
        }}
      >
        {[
          {
            icon: "🧠",
            title: "AI Analysis",
            desc: "Claude powered market analysis & trade intelligence.",
            color: C.cyan,
          },

          {
            icon: "🐋",
            title: "Whale Tracking",
            desc: "Monitor large wallet movements and exchange flows.",
            color: C.green,
          },

          {
            icon: "📊",
            title: "Smart Money",
            desc: "Order blocks, FVG, BOS & liquidity zones.",
            color: C.purple,
          },

          {
            icon: "⚡",
            title: "Live Alerts",
            desc: "Instant volatility and breakout notifications.",
            color: C.amber,
          },
        ].map((item, index) => (
          <div
            key={index}
            style={{
              background: C.card,

              border: `1px solid ${C.border}`,

              borderRadius: 16,

              padding: 22,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,

                borderRadius: 12,

                background: `${item.color}18`,

                display: "flex",
                alignItems: "center",
                justifyContent: "center",

                fontSize: 24,

                marginBottom: 16,
              }}
            >
              {item.icon}
            </div>

            <h3
              style={{
                fontSize: 16,
                fontWeight: 800,

                color: item.color,

                marginBottom: 8,
              }}
            >
              {item.title}
            </h3>

            <p
              style={{
                fontSize: 13,

                color: C.textMuted,

                lineHeight: 1.7,
              }}
            >
              {item.desc}
            </p>
          </div>
        ))}
      </div>

      {/* AI SUMMARY */}
      <div
        style={{
          background: C.card,

          border: `1px solid ${C.purple}33`,

          borderRadius: 16,

          padding: 24,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,

            marginBottom: 18,
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,

              borderRadius: 10,

              background: C.purpleDim,

              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            🤖
          </div>

          <div>
            <div
              style={{
                fontSize: 14,
                fontWeight: 800,

                color: C.purple,
              }}
            >
              AI MARKET BRIEF
            </div>

            <div
              style={{
                fontSize: 11,

                color: C.textMuted,
              }}
            >
              Auto generated analysis
            </div>
          </div>
        </div>

        {summaryLoading ? (
          <div
            style={{
              color: C.textMuted,

              fontSize: 13,
            }}
          >
            Generating AI market
            summary...
          </div>
        ) : aiSummary ? (
          <>
            {/* SUMMARY */}
            <p
              style={{
                fontSize: 14,

                color: C.text,

                lineHeight: 1.8,

                marginBottom: 20,
              }}
            >
              {aiSummary.summary ||
                "Market remains volatile with strong institutional activity and mixed macro signals."}
            </p>

            {/* CONFIDENCE */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <span
                style={{
                  fontSize: 11,

                  color: C.textMuted,

                  minWidth: 90,
                }}
              >
                AI Confidence
              </span>

              <ProgressBar
                value={
                  aiSummary.confidence ||
                  78
                }
                color={C.purple}
                C={C}
              />

              <span
                className="mono"
                style={{
                  fontSize: 11,

                  color: C.purple,

                  minWidth: 40,
                }}
              >
                {aiSummary.confidence ||
                  78}
                %
              </span>
            </div>
          </>
        ) : (
          <div
            style={{
              fontSize: 13,

              color: C.textMuted,
            }}
          >
            AI summary unavailable.
          </div>
        )}
      </div>
    </div>
  );
}

export default HomePage;