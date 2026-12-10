export function genCandles(
  base,
  volatility,
  count = 40
) {
  const candles = [];

  let price = base;

  for (let i = 0; i < count; i++) {
    // OPEN PRICE
    const open = price;

    // RANDOM PRICE MOVEMENT
    const change =
      (Math.random() - 0.48) * volatility;

    // CLOSE PRICE
    const close = open + change;

    // HIGH PRICE
    const high =
      Math.max(open, close) +
      Math.random() *
        volatility *
        0.4;

    // LOW PRICE
    const low =
      Math.min(open, close) -
      Math.random() *
        volatility *
        0.4;

    // SAVE CANDLE
    candles.push({
      open,
      close,
      high,
      low,

      volume:
        Math.random() * 1000 +
        200,
    });

    // NEXT CANDLE START
    price = close;
  }

  return candles;
}

export default genCandles;