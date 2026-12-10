import Badge from "../ui/Badge";
import StatCard from "../ui/StatCard";

function SRPanel({ coin, data, currentPrice, C }) {
  if (!data) return null;

  const biasColor =
    data.bias === "BULLISH"
      ? C.green
      : data.bias === "BEARISH"
      ? C.red
      : C.amber;

  return (
    <div>
      {/* TOP STATS */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <StatCard
          label="BIAS"
          value={data.bias}
          color={biasColor}
        />

        <StatCard
          label="CONFIDENCE"
          value={`${data.confidence}%`}
          color={C.cyan}
        />

        <StatCard
          label="BREAKOUT ZONE"
          value={`$${data.breakout.toLocaleString()}`}
          color={C.amber}
        />
      </div>

      {/* SUPPORT + RESISTANCE */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 14,
        }}
      >
        {/* SUPPORT */}
        <div
          style={{
            background: C.bg2,
            border: `1px solid ${C.green}22`,
            borderRadius: 10,
            padding: "14px",
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: C.green,
              marginBottom: 12,
              letterSpacing: "0.06em",
            }}
          >
            SUPPORT LEVELS
          </div>

          {data.support.map((support, index) => (
            <div
              key={index}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "8px 0",
                borderBottom:
                  index !== data.support.length - 1
                    ? `1px solid ${C.border}`
                    : "none",
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  color: C.textMuted,
                }}
              >
                S{index + 1}
              </span>

              <span
                className="mono"
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: C.green,
                }}
              >
                ${support.toLocaleString()}
              </span>

              <span
                style={{
                  fontSize: 10,
                  color: C.textDim,
                }}
              >
                {currentPrice > support
                  ? "Above"
                  : "Below"}
              </span>
            </div>
          ))}
        </div>

        {/* RESISTANCE */}
        <div
          style={{
            background: C.bg2,
            border: `1px solid ${C.red}22`,
            borderRadius: 10,
            padding: "14px",
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: C.red,
              marginBottom: 12,
              letterSpacing: "0.06em",
            }}
          >
            RESISTANCE LEVELS
          </div>

          {data.resistance.map((resistance, index) => (
            <div
              key={index}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "8px 0",
                borderBottom:
                  index !== data.resistance.length - 1
                    ? `1px solid ${C.border}`
                    : "none",
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  color: C.textMuted,
                }}
              >
                R{index + 1}
              </span>

              <span
                className="mono"
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: C.red,
                }}
              >
                ${resistance.toLocaleString()}
              </span>

              <span
                style={{
                  fontSize: 10,
                  color: C.textDim,
                }}
              >
                {currentPrice < resistance
                  ? "Below"
                  : "Above"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* SMART MONEY ZONES */}
      <div
        style={{
          marginTop: 16,
          background: C.bg2,
          border: `1px solid ${C.border}`,
          borderRadius: 10,
          padding: "14px",
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: C.textMuted,
            marginBottom: 12,
            letterSpacing: "0.06em",
          }}
        >
          SMART MONEY ZONES
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {data.zones.map((zone, index) => (
            <div
              key={index}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              {/* TYPE */}
              <Badge
                label={zone.type}
                color={
                  zone.type === "DEMAND"
                    ? C.green
                    : C.red
                }
              />

              {/* PRICE */}
              <span
                className="mono"
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: C.text,
                }}
              >
                ${zone.price.toLocaleString()}
              </span>

              {/* STRENGTH */}
              <Badge
                label={zone.strength}
                color={
                  zone.strength === "STRONG"
                    ? C.cyan
                    : zone.strength === "MEDIUM"
                    ? C.amber
                    : C.textMuted
                }
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default SRPanel;