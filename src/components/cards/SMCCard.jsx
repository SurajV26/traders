import Badge from "../ui/Badge";
import ProgressBar from "../ui/ProgressBar";

function SMCCard({ sig, C }) {
  const directionColor =
    sig.direction === "BULLISH" ? C.green : C.red;

  const typeColor =
    {
      "ORDER BLOCK": C.cyan,
      FVG: C.purple,
      BOS: C.green,
      CHOCH: C.amber,
      "LIQUIDITY GRAB": C.red,
    }[sig.type] || C.textMuted;

  return (
    <div
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 12,
        padding: "16px",
        transition: "0.2s ease",
      }}
    >
      {/* TOP SECTION */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
          marginBottom: 12,
        }}
      >
        {/* TYPE */}
        <Badge label={sig.type} color={typeColor} />

        {/* COIN */}
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: C.textMuted,
            letterSpacing: "0.04em",
          }}
        >
          {sig.coin}
        </span>

        {/* DIRECTION */}
        <Badge
          label={sig.direction}
          color={directionColor}
        />

        {/* LEVEL */}
        <span
          className="mono"
          style={{
            marginLeft: "auto",
            fontSize: 13,
            fontWeight: 700,
            color: C.text,
          }}
        >
          {sig.level}
        </span>
      </div>

      {/* DESCRIPTION */}
      <p
        style={{
          fontSize: 12,
          color: C.textMuted,
          lineHeight: 1.6,
          marginBottom: 14,
        }}
      >
        {sig.desc}
      </p>

      {/* STRENGTH */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <span
          style={{
            fontSize: 11,
            color: C.textMuted,
            minWidth: 90,
          }}
        >
          Signal Strength
        </span>

        <div style={{ flex: 1 }}>
          <ProgressBar
            value={sig.strength}
            color={typeColor}
          />
        </div>

        <span
          className="mono"
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: typeColor,
            minWidth: 40,
            textAlign: "right",
          }}
        >
          {sig.strength}%
        </span>
      </div>
    </div>
  );
}

export default SMCCard;