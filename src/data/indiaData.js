const indiaData = {
  NIFTY: {
    name: "NIFTY 50",

    ltp: 24962,
    change: 0.84,

    support: [24850, 24700, 24550],

    resistance: [25100, 25250, 25400],

    demandZone: "24780–24820",
    supplyZone: "25140–25180",

    bullishAbove: 25120,
    bearishBelow: 24780,

    bias: "BULLISH",

    oi: {
      pcr: 1.24,
      changePcr: 0.08,
      maxPain: 24900,
    },
  },

  BANKNIFTY: {
    name: "BANK NIFTY",

    ltp: 53248,
    change: -0.32,

    support: [52800, 52400, 52000],

    resistance: [53600, 54000, 54500],

    demandZone: "52750–52900",
    supplyZone: "53700–53850",

    bullishAbove: 53500,
    bearishBelow: 52750,

    bias: "NEUTRAL",

    oi: {
      pcr: 0.98,
      changePcr: -0.04,
      maxPain: 53000,
    },
  },
};

export default indiaData;