function TickerBar({ prices, C }) {
  const items = Object.entries(prices).map(([sym, data]) => ({
    sym,
    price: data.price,
    change: data.change,
  }));

  // infinite loop effect
  const tickerItems = [...items, ...items];

  return (
    <div
      style={{
        background: C.bg1,
        borderBottom: `1px solid ${C.border}`,
        height: 36,
        overflow: "hidden",
        position: "relative",
        display: "flex",
        alignItems: "center",
      }}
    >
      {/* Animated Track */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          whiteSpace: "nowrap",
          animation: "ticker 30s linear infinite",
          minWidth: "max-content",
        }}
      >
        {tickerItems.map((item, index) => {
          const isPositive = item.change >= 0;

          return (
            <div
              key={`${item.sym}-${index}`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "0 22px",
                height: 36,
                borderRight: `1px solid ${C.border}`,
                flexShrink: 0,
              }}
            >
              {/* Coin Symbol */}
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: C.textMuted,
                  letterSpacing: "0.05em",
                }}
              >
                {item.sym}
              </span>

              {/* Price */}
              <span
                className="mono"
                style={{
                  fontSize: 12,
                  color: C.text,
                  fontWeight: 600,
                }}
              >
                ${item.price.toLocaleString()}
              </span>

              {/* Change */}
              <span
                className="mono"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: isPositive ? C.green : C.red,
                }}
              >
                {isPositive ? "+" : ""}
                {item.change.toFixed(2)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default TickerBar;