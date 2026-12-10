function ProgressBar({
  value,
  max = 100,
  color,
  height = 5,
  C,
}) {
  // prevent overflow
  const percentage = Math.min(
    (value / max) * 100,
    100
  );

  return (
    <div
      style={{
        width: "100%",
        height,

        background: C.bg3,

        borderRadius: 999,

        overflow: "hidden",

        position: "relative",
      }}
    >
      {/* FILL */}
      <div
        style={{
          width: `${percentage}%`,
          height: "100%",

          background: color,

          borderRadius: 999,

          transition: "width 0.6s ease",
        }}
      />
    </div>
  );
}

export default ProgressBar;