import Badge from "../ui/Badge";

function WhaleCard({ alert, C }) {
  const impactColor =
    alert.impact === "BULLISH"
      ? C.green
      : alert.impact === "BEARISH"
      ? C.red
      : C.textMuted;

  const typeColor =
    alert.type === "INFLOW"
      ? C.red
      : alert.type === "OUTFLOW"
      ? C.green
      : C.amber;

  const icon =
    alert.type === "INFLOW"
      ? "📥"
      : alert.type === "OUTFLOW"
      ? "📤"
      : alert.type === "MINT"
      ? "🏦"
      : "🔄";

  return (
    <div
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 12,
        padding: "14px 16px",
        display: "flex",
        alignItems: "center",
        gap: 14,
        transition: "0.2s ease",
      }}
    >
      {/* ICON */}
      <div
        style={{
          width: 42,
          height: 42,
          borderRadius: 10,
          background: `${typeColor}1A`,
          border: `1px solid ${typeColor}33`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 16,
          flexShrink: 0,
        }}
      >
        {icon}
      </div>

      {/* CONTENT */}
      <div
        style={{
          flex: 1,
          minWidth: 0,
        }}
      >
        {/* TOP */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 6,
          }}
        >
          {/* TYPE */}
          <Badge
            label={alert.type}
            color={typeColor}
          />

          {/* AMOUNT */}
          <span
            className="mono"
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: C.text,
            }}
          >
            {alert.amount}
          </span>

          {/* USD */}
          <span
            style={{
              fontSize: 12,
              color: C.textMuted,
            }}
          >
            {alert.usd}
          </span>
        </div>

        {/* TRANSFER DETAILS */}
        <div
          style={{
            fontSize: 11,
            color: C.textMuted,
            lineHeight: 1.5,
          }}
        >
          {alert.from} → {alert.to} · {alert.time}
        </div>
      </div>

      {/* IMPACT */}
      <Badge
        label={alert.impact}
        color={impactColor}
      />
    </div>
  );
}

export default WhaleCard;