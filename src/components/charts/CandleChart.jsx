function CandleChart({
  candles,
  width = 600,
  height = 220,
  srData,
  C,
}) {
  if (!candles || candles.length === 0) {
    return null;
  }

  // PRICE RANGE
  const prices = candles.flatMap((candle) => [
    candle.high,
    candle.low,
  ]);

  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const range = maxPrice - minPrice;

  // PADDING
  const padH = 24;
  const padV = 20;

  // CHART SIZE
  const chartWidth = width - padH * 2;
  const chartHeight = height - padV * 2;

  // SCALE FUNCTIONS
  const xScale = (index) =>
    padH +
    (index / (candles.length - 1)) * chartWidth;

  const yScale = (price) =>
    padV +
    (1 - (price - minPrice) / range) *
      chartHeight;

  // CANDLE WIDTH
  const candleWidth = Math.max(
    2,
    (chartWidth / candles.length) * 0.6
  );

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      style={{
        display: "block",
        borderRadius: 10,
        overflow: "hidden",
      }}
    >
      {/* GRID */}
      <defs>
        <pattern
          id="grid"
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 40 0 L 0 0 0 40"
            fill="none"
            stroke={C.border}
            strokeWidth="0.5"
          />
        </pattern>
      </defs>

      {/* BACKGROUND GRID */}
      <rect
        width={width}
        height={height}
        fill="url(#grid)"
        opacity={0.5}
      />

      {/* SUPPORT LEVELS */}
      {srData?.support?.slice(0, 2).map(
        (support, index) => (
          <g key={`support-${index}`}>
            <line
              x1={padH}
              y1={yScale(support)}
              x2={width - padH}
              y2={yScale(support)}
              stroke={C.green}
              strokeWidth={1}
              strokeDasharray="4,4"
              opacity={0.7}
            />

            <text
              x={padH + 4}
              y={yScale(support) - 4}
              fill={C.green}
              fontSize={9}
              opacity={0.9}
              className="mono"
            >
              S {support.toLocaleString()}
            </text>
          </g>
        )
      )}

      {/* RESISTANCE LEVELS */}
      {srData?.resistance
        ?.slice(0, 2)
        .map((resistance, index) => (
          <g key={`resistance-${index}`}>
            <line
              x1={padH}
              y1={yScale(resistance)}
              x2={width - padH}
              y2={yScale(resistance)}
              stroke={C.red}
              strokeWidth={1}
              strokeDasharray="4,4"
              opacity={0.7}
            />

            <text
              x={padH + 4}
              y={yScale(resistance) - 4}
              fill={C.red}
              fontSize={9}
              opacity={0.9}
              className="mono"
            >
              R {resistance.toLocaleString()}
            </text>
          </g>
        ))}

      {/* CANDLES */}
      {candles.map((candle, index) => {
        const x = xScale(index);

        const isBullish =
          candle.close >= candle.open;

        const candleColor = isBullish
          ? C.green
          : C.red;

        const yOpenCloseTop = yScale(
          Math.max(candle.open, candle.close)
        );

        const yOpenCloseBottom = yScale(
          Math.min(candle.open, candle.close)
        );

        const bodyHeight = Math.max(
          1,
          yOpenCloseBottom - yOpenCloseTop
        );

        return (
          <g key={index}>
            {/* WICK */}
            <line
              x1={x}
              y1={yScale(candle.high)}
              x2={x}
              y2={yScale(candle.low)}
              stroke={candleColor}
              strokeWidth={1}
              opacity={0.8}
            />

            {/* BODY */}
            <rect
              x={x - candleWidth / 2}
              y={yOpenCloseTop}
              width={candleWidth}
              height={bodyHeight}
              fill={candleColor}
              opacity={0.9}
              rx={1}
            />
          </g>
        );
      })}
    </svg>
  );
}

export default CandleChart;