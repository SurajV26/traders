function LiveDot({ color }) {
  return (
    <span
      style={{
        display: "inline-block",

        width: 8,
        height: 8,

        borderRadius: "50%",

        background: color,

        boxShadow: `0 0 10px ${color}`,

        animation: "pulse 1.5s ease infinite",

        flexShrink: 0,
      }}
    />
  );
}

export default LiveDot;