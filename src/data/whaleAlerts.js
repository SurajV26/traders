const whaleAlerts = [
  {
    id: 1,

    type: "INFLOW",

    amount: "3,420 BTC",
    usd: "$230.5M",

    from: "Unknown Wallet",
    to: "Binance",

    time: "3m ago",

    impact: "BEARISH",
  },

  {
    id: 2,

    type: "OUTFLOW",

    amount: "12,000 ETH",
    usd: "$38.9M",

    from: "Coinbase",
    to: "Cold Wallet",

    time: "7m ago",

    impact: "BULLISH",
  },

  {
    id: 3,

    type: "TRANSFER",

    amount: "500M USDT",
    usd: "$500M",

    from: "Tether Treasury",
    to: "Multiple Exchanges",

    time: "12m ago",

    impact: "BULLISH",
  },

  {
    id: 4,

    type: "MINT",

    amount: "200M USDC",
    usd: "$200M",

    from: "Circle",
    to: "Coinbase",

    time: "18m ago",

    impact: "NEUTRAL",
  },

  {
    id: 5,

    type: "INFLOW",

    amount: "8,200 SOL",
    usd: "$1.46M",

    from: "Unknown",
    to: "Kraken",

    time: "25m ago",

    impact: "BEARISH",
  },
];

export default whaleAlerts;