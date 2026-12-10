function Badge({
  label,
  color,
  bg,
  C,
}) {
  const backgroundColor =
    bg || `${color}1A`;

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",

        padding: "3px 8px",

        background: backgroundColor,
        color: color,

        border: `1px solid ${color}33`,
        borderRadius: 6,

        fontSize: 10,
        fontWeight: 700,
        letterSpacing: "0.05em",

        whiteSpace: "nowrap",
        lineHeight: 1,

        userSelect: "none",
      }}
    >
      {label}
    </span>
  );
}

export default Badge;