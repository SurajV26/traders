import { useState } from "react";

import CandleChart from "../components/charts/CandleChart";

import Badge from "../components/ui/Badge";
import ProgressBar from "../components/ui/ProgressBar";
import SectionHeader from "../components/ui/SectionHeader";
import StatCard from "../components/ui/StatCard";

import indiaData from "../data/indiaData";
import indiaStocks from "../data/indiaStocks";

import { fetchAIAnalysis } from "../services/aiService";

import { C } from "../utils/constants";
import { genCandles } from "../utils/genCandles";

function IndiaDashboard() {
  const [selected, setSelected] =
    useState("NIFTY");

  const [aiAnalysis, setAiAnalysis] =
    useState(null);

  const [
    analysisLoading,
    setAnalysisLoading,
  ] = useState(false);

  const [activeTab, setActiveTab] =
    useState("overview");

  const data = indiaData[selected];

  // CANDLES
  const indiaCandles = {
    NIFTY: genCandles(24962, 80, 40),

    BANKNIFTY: genCandles(
      53248,
      250,
      40
    ),
  };

  // AI ANALYSIS
  const runAIAnalysis = async () => {
    try {
      const cacheKey = `india_${selected}_${new Date().getHours()}`;

      const cached =
        sessionStorage.getItem(cacheKey);

      if (cached) {
        setAiAnalysis(JSON.parse(cached));
        return;
      }

      setAnalysisLoading(true);

      const result =
        await fetchAIAnalysis(
          "Analyze this Indian index.",
          {
            index: selected,
            ltp: data.ltp,
            change: data.change,
            bias: data.bias,
            support: data.support,
            resistance: data.resistance,
            oi: data.oi,
          }
        );

      setAiAnalysis(result);

      sessionStorage.setItem(
        cacheKey,
        JSON.stringify(result)
      );
    } catch (error) {
      console.error(error);
    } finally {
      setAnalysisLoading(false);
    }
  };

  return (
    <div
      style={{
        padding: "20px",
        maxWidth: 1200,
        margin: "0 auto",
      }}
    >
      {/* INDEX SELECTOR */}
      <div
        style={{
          display: "flex",
          gap: 12,

          marginBottom: 20,
        }}
      >
        {Object.entries(indiaData).map(
          ([index, item]) => {
            const active =
              selected === index;

            return (
              <button
                key={index}
                className="btn"
                onClick={() => {
                  setSelected(index);
                  setAiAnalysis(null);
                }}
                style={{
                  flex: 1,

                  display: "flex",
                  alignItems: "center",
                  gap: 12,

                  padding: "14px 18px",

                  background: active
                    ? C.greenDim
                    : C.card,

                  border: `1px solid ${
                    active
                      ? C.green
                      : C.border
                  }`,

                  borderRadius: 12,

                  transition: "0.2s ease",
                }}
              >
                <div
                  style={{
                    textAlign: "left",
                  }}
                >
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 800,

                      color: active
                        ? C.green
                        : C.text,
                    }}
                  >
                    {index}
                  </div>

                  <div
                    className="mono"
                    style={{
                      fontSize: 18,
                      fontWeight: 800,

                      color: C.text,
                    }}
                  >
                    {item.ltp.toLocaleString()}
                  </div>
                </div>

                <div
                  style={{
                    marginLeft: "auto",

                    textAlign: "right",
                  }}
                >
                  <div
                    className="mono"
                    style={{
                      fontSize: 13,

                      color:
                        item.change >= 0
                          ? C.green
                          : C.red,
                    }}
                  >
                    {item.change >= 0
                      ? "+"
                      : ""}
                    {item.change}%
                  </div>

                  <Badge
                    label={item.bias}
                    color={
                      item.bias ===
                      "BULLISH"
                        ? C.green
                        : item.bias ===
                          "NEUTRAL"
                        ? C.amber
                        : C.red
                    }
                  />
                </div>
              </button>
            );
          }
        )}
      </div>

      {/* TABS */}
      <div
        style={{
          display: "flex",
          gap: 4,

          background: C.bg1,

          borderRadius: 10,

          padding: 4,

          marginBottom: 20,

          overflowX: "auto",
        }}
      >
        {[
          "overview",
          "support/resistance",
          "oi analysis",
          "stocks",
          "news",
        ].map((tab) => {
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

                whiteSpace: "nowrap",

                textTransform:
                  "uppercase",

                fontSize: 11,
                fontWeight: 700,

                color: active
                  ? C.green
                  : C.textMuted,

                background: active
                  ? C.greenDim
                  : "transparent",

                border: `1px solid ${
                  active
                    ? `${C.green}44`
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
                  style={{
                    fontSize: 18,
                    fontWeight: 800,

                    color: C.text,
                  }}
                >
                  {selected}
                </span>

                <span
                  className="mono"
                  style={{
                    fontSize: 24,
                    fontWeight: 800,

                    color: C.green,

                    marginLeft: 12,
                  }}
                >
                  ₹
                  {data.ltp.toLocaleString()}
                </span>
              </div>
            </div>

            <CandleChart
              candles={
                indiaCandles[selected]
              }
              height={220}
              srData={{
                support: data.support,
                resistance:
                  data.resistance,
              }}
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
              label="BULLISH ABOVE"
              value={`₹${data.bullishAbove.toLocaleString()}`}
              color={C.green}
              C={C}
            />

            <StatCard
              label="BEARISH BELOW"
              value={`₹${data.bearishBelow.toLocaleString()}`}
              color={C.red}
              C={C}
            />

            <StatCard
              label="DEMAND ZONE"
              value={data.demandZone}
              color={C.cyan}
              C={C}
            />

            <StatCard
              label="SUPPLY ZONE"
              value={data.supplyZone}
              color={C.amber}
              C={C}
            />
          </div>

          {/* AI ANALYSIS */}
          <div
            style={{
              background: C.card,

              border: `1px solid ${C.green}33`,

              borderRadius: 12,

              padding: 18,
            }}
          >
            <SectionHeader
              title={`🤖 AI ANALYSIS — ${selected}`}
              sub="Hourly cached analysis"
              action={
                <button
                  className="btn"
                  onClick={runAIAnalysis}
                  style={{
                    padding: "7px 14px",

                    background:
                      C.greenDim,

                    border: `1px solid ${C.green}44`,

                    borderRadius: 8,

                    color: C.green,

                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {analysisLoading
                    ? "Analyzing..."
                    : "Run AI Analysis"}
                </button>
              }
              C={C}
            />

            {aiAnalysis ? (
              <div
                style={{
                  display: "grid",

                  gridTemplateColumns:
                    "1fr 1fr",

                  gap: 12,
                }}
              >
                {[
                  [
                    "Intraday View",
                    aiAnalysis.intraday,
                  ],

                  [
                    "Positional View",
                    aiAnalysis.positional,
                  ],

                  [
                    "Key Level",
                    aiAnalysis.keyLevel,
                  ],

                  [
                    "Option Strategy",
                    aiAnalysis.optionStrategy,
                  ],

                  [
                    "Risk Factor",
                    aiAnalysis.riskFactor,
                  ],

                  [
                    "Day Target",
                    aiAnalysis.targetForDay,
                  ],
                ].map(
                  ([key, value]) =>
                    value && (
                      <div
                        key={key}
                        style={{
                          background:
                            C.bg2,

                          borderRadius: 10,

                          padding:
                            "12px 14px",
                        }}
                      >
                        <div
                          style={{
                            fontSize: 10,

                            color:
                              C.textMuted,

                            marginBottom: 4,
                          }}
                        >
                          {key.toUpperCase()}
                        </div>

                        <div
                          style={{
                            fontSize: 12,

                            color: C.text,

                            lineHeight: 1.5,
                          }}
                        >
                          {value}
                        </div>
                      </div>
                    )
                )}
              </div>
            ) : (
              <p
                style={{
                  fontSize: 12,

                  color: C.textMuted,

                  lineHeight: 1.7,
                }}
              >
                Run AI analysis for
                intraday & positional
                outlook.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default IndiaDashboard;