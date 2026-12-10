function MiniChart({
  data,
  color,
  width = 80,
  height = 32,
}) {
  if (!data || data.length === 0) {
    return null;
  }

  const min = Math.min(...data);
  const max = Math.max(...data);

  // prevent divide by zero
  const range = max - min || 1;

  // generate points
  const points = data.map((value, index) => {
    const x =
      (index / (data.length - 1)) * width;

    const y =
      height -
      ((value - min) / range) * height;

    return [x, y];
  });

  // create svg path
  const path = points
    .map(([x, y], index) => {
      return `${index === 0 ? "M" : "L"}${x.toFixed(
        1
      )},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        overflow: "visible",
        display: "block",
      }}
    >
      {/* LINE */}
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default MiniChart;