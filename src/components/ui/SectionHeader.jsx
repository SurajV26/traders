function SectionHeader({
  title,
  sub,
  action,
  C,
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: 12,
        marginBottom: 16,
        flexWrap: "wrap",
      }}
    >
      {/* LEFT */}
      <div>
        <h3
          style={{
            fontSize: 14,
            fontWeight: 700,
            color: C.text,
            letterSpacing: "0.05em",
            lineHeight: 1.4,
          }}
        >
          {title}
        </h3>

        {sub && (
          <p
            style={{
              marginTop: 4,
              fontSize: 11,
              color: C.textMuted,
              lineHeight: 1.5,
            }}
          >
            {sub}
          </p>
        )}
      </div>

      {/* RIGHT ACTION */}
      {action && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexShrink: 0,
          }}
        >
          {action}
        </div>
      )}
    </div>
  );
}

export default SectionHeader;