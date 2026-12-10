import Badge from "../ui/Badge";

function NewsCard({ item, onAIAnalyze, analyzing, C }) {
  const impactColor =
    item.impact === "HIGH"
      ? C.red
      : item.impact === "MEDIUM"
      ? C.amber
      : C.textMuted;

  const sentimentColor =
    item.sentiment === "BULLISH"
      ? C.green
      : item.sentiment === "BEARISH"
      ? C.red
      : C.textMuted;

  return (
    <div
      className="anim-slide"
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 12,
        padding: "16px",
        transition: "0.2s ease",
      }}
    >
      {/* TOP */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
          marginBottom: 12,
        }}
      >
        {/* HEADLINE */}
        <p
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: C.text,
            lineHeight: 1.5,
            flex: 1,
          }}
        >
          {item.headline}
        </p>

        {/* BADGES */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 5,
            alignItems: "flex-end",
            flexShrink: 0,
          }}
        >
          <Badge label={item.impact} color={impactColor} />
          <Badge label={item.sentiment} color={sentimentColor} />
        </div>
      </div>

      {/* META */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        {/* SOURCE */}
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: C.cyan,
            letterSpacing: "0.04em",
          }}
        >
          {item.source}
        </span>

        {/* TIME */}
        <span
          style={{
            fontSize: 11,
            color: C.textDim,
          }}
        >
          {item.time}
        </span>

        {/* COIN */}
        <Badge label={item.coin} color={C.textMuted} />

        {/* AI BUTTON */}
        {item.impact === "HIGH" && (
          <button
            className="btn"
            onClick={() => onAIAnalyze(item)}
            disabled={analyzing}
            style={{
              marginLeft: "auto",
              padding: "5px 10px",
              borderRadius: 6,
              border: `1px solid ${C.purple}33`,
              background: C.purpleDim,
              color: C.purple,
              fontSize: 10,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              gap: 6,
              cursor: "pointer",
              opacity: analyzing ? 0.7 : 1,
            }}
          >
            {analyzing ? "Analyzing..." : "🤖 AI Deep Dive"}
          </button>
        )}
      </div>

      {/* AI ANALYSIS */}
      {item.aiAnalysis && (
        <div
          style={{
            marginTop: 14,
            padding: "12px",
            borderRadius: 8,
            background: C.purpleDim,
            border: `1px solid ${C.purple}22`,
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: C.purple,
              lineHeight: 1.6,
            }}
          >
            🤖 {item.aiAnalysis}
          </p>
        </div>
      )}
    </div>
  );
}

export default NewsCard;