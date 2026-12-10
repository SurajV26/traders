const supportResData = {
  BTC: {
    support: [65200, 62800, 60000],

    resistance: [68500, 70000, 72000],

    breakout: 68200,

    bias: "BULLISH",

    confidence: 78,

    zones: [
      {
        price: 64800,
        type: "DEMAND",
        strength: "STRONG",
      },

      {
        price: 63200,
        type: "DEMAND",
        strength: "MEDIUM",
      },

      {
        price: 69100,
        type: "SUPPLY",
        strength: "STRONG",
      },
    ],
  },

  ETH: {
    support: [3100, 2950, 2800],

    resistance: [3400, 3600, 3800],

    breakout: 3350,

    bias: "NEUTRAL",

    confidence: 62,

    zones: [
      {
        price: 3080,
        type: "DEMAND",
        strength: "STRONG",
      },

      {
        price: 2920,
        type: "DEMAND",
        strength: "WEAK",
      },

      {
        price: 3420,
        type: "SUPPLY",
        strength: "STRONG",
      },
    ],
  },

  SOL: {
    support: [165, 155, 148],

    resistance: [185, 195, 210],

    breakout: 183,

    bias: "BULLISH",

    confidence: 84,

    zones: [
      {
        price: 162,
        type: "DEMAND",
        strength: "STRONG",
      },

      {
        price: 154,
        type: "DEMAND",
        strength: "MEDIUM",
      },

      {
        price: 188,
        type: "SUPPLY",
        strength: "MEDIUM",
      },
    ],
  },

  XRP: {
    support: [0.58, 0.54, 0.5],

    resistance: [0.65, 0.72, 0.8],

    breakout: 0.644,

    bias: "BULLISH",

    confidence: 71,

    zones: [
      {
        price: 0.577,
        type: "DEMAND",
        strength: "STRONG",
      },

      {
        price: 0.535,
        type: "DEMAND",
        strength: "MEDIUM",
      },

      {
        price: 0.66,
        type: "SUPPLY",
        strength: "STRONG",
      },
    ],
  },

  BNB: {
    support: [590, 575, 560],

    resistance: [625, 640, 660],

    breakout: 622,

    bias: "BEARISH",

    confidence: 55,

    zones: [
      {
        price: 588,
        type: "DEMAND",
        strength: "MEDIUM",
      },

      {
        price: 572,
        type: "DEMAND",
        strength: "STRONG",
      },

      {
        price: 628,
        type: "SUPPLY",
        strength: "STRONG",
      },
    ],
  },
};

export default supportResData;