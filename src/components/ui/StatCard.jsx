function StatCard({
  label,
  value,
  sub,
  color,
  icon,
  C,
}) {
  return (
    <div
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 12,

        padding: "14px 16px",

        transition: "0.2s ease",

        display: "flex",
        flexDirection: "column",
        gap: 4,
      }}
    >
      {/* LABEL */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,

          fontSize: 11,
          fontWeight: 600,

          color: C.textMuted,

          letterSpacing: "0.04em",
        }}
      >
        {icon && (
          <span
            style={{
              fontSize: 14,
              lineHeight: 1,
            }}
          >
            {icon}
          </span>
        )}

        <span>{label}</span>
      </div>

      {/* VALUE */}
      <div
        className="mono"
        style={{
          fontSize: 22,
          fontWeight: 700,

          color: color,

          letterSpacing: "-0.03em",

          lineHeight: 1.2,
        }}
      >
        {value}
      </div>

      {/* SUBTEXT */}
      {sub && (
        <div
          style={{
            fontSize: 11,
            color: C.textMuted,
            lineHeight: 1.4,
          }}
        >
          {sub}
        </div>
      )}
    </div>
  );
}

export default StatCard;