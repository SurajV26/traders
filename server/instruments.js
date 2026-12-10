const india = { market: "India", exchange: "NSE", currency: "INR", zone: "Asia/Kolkata", open: "09:15", close: "15:30", benchmark: "^NSEI" };
const us = { market: "US", exchange: "US stocks", currency: "USD", zone: "America/New_York", open: "09:30", close: "16:00", benchmark: "^GSPC" };
const crypto = { market: "Crypto", exchange: "Crypto", currency: "USD", zone: "UTC", open: "00:00", close: "00:00", continuous: true };
const canada = { ...us, market: "Canada", exchange: "TSX", currency: "CAD", zone: "America/Toronto", benchmark: "^GSPTSE" };
const london = { market: "Europe", exchange: "London", currency: "GBp", zone: "Europe/London", open: "08:00", close: "16:30", benchmark: "^FTSE" };
const xetra = { market: "Europe", exchange: "Xetra", currency: "EUR", zone: "Europe/Berlin", open: "09:00", close: "17:30", benchmark: "^GDAXI" };
const paris = { ...xetra, exchange: "Paris", zone: "Europe/Paris", benchmark: "^FCHI" };
const amsterdam = { ...xetra, exchange: "Amsterdam", zone: "Europe/Amsterdam", benchmark: "^AEX" };
const tokyo = { market: "Asia-Pacific", exchange: "Tokyo", currency: "JPY", zone: "Asia/Tokyo", open: "09:00", close: "15:30", benchmark: "^N225" };
const hongKong = { ...tokyo, exchange: "Hong Kong", currency: "HKD", zone: "Asia/Hong_Kong", open: "09:30", close: "16:00", benchmark: "^HSI" };
const sydney = { ...tokyo, exchange: "ASX", currency: "AUD", zone: "Australia/Sydney", open: "10:00", close: "16:00", benchmark: "^AXJO" };
const seoul = { ...tokyo, exchange: "KRX", currency: "KRW", zone: "Asia/Seoul", benchmark: "^KS11" };
const forex = { market: "Forex", exchange: "Forex", zone: "UTC", open: "00:00", close: "23:59", utcDate: true, chartOnly: true };
const futures = { market: "Commodities", exchange: "Futures", currency: "USD", zone: "America/New_York", open: "00:00", close: "17:00", utcDate: true, chartOnly: true };

export const assets = [
  { ...india, symbol: "RELIANCE.NS", ticker: "RELIANCE", name: "Reliance Industries", aliases: ["Reliance Industries"], groww: "NSE-RELIANCE" },
  { ...india, symbol: "TCS.NS", ticker: "TCS", name: "Tata Consultancy Services", aliases: ["Tata Consultancy", "TCS"], groww: "NSE-TCS" },
  { ...india, symbol: "HDFCBANK.NS", ticker: "HDFCBANK", name: "HDFC Bank", aliases: ["HDFC Bank"], groww: "NSE-HDFCBANK" },
  { ...india, symbol: "INFY.NS", ticker: "INFY", name: "Infosys", aliases: ["Infosys"], groww: "NSE-INFY" },
  { ...india, symbol: "ITC.NS", ticker: "ITC", name: "ITC Limited", aliases: ["ITC Limited", "ITC shares"], groww: "NSE-ITC" },
  { ...india, symbol: "BAJFINANCE.NS", ticker: "BAJFINANCE", name: "Bajaj Finance", aliases: ["Bajaj Finance"], groww: "NSE-BAJFINANCE" },
  { ...us, symbol: "AAPL", ticker: "AAPL", name: "Apple", aliases: ["Apple"], query: '"Apple stock" OR "AAPL"' },
  { ...us, symbol: "NVDA", ticker: "NVDA", name: "NVIDIA", aliases: ["NVIDIA"], query: '"NVIDIA stock" OR "NVDA"' },
  { ...us, symbol: "MSFT", ticker: "MSFT", name: "Microsoft", aliases: ["Microsoft"] },
  { ...crypto, symbol: "BTC-USD", ticker: "BTC", name: "Bitcoin", aliases: ["Bitcoin", "BTC"], benchmark: "ETH-USD" },
  { ...crypto, symbol: "ETH-USD", ticker: "ETH", name: "Ethereum", aliases: ["Ethereum", "Ether"], benchmark: "BTC-USD" },
];

export const benchmarks = [
  { ...india, symbol: "^NSEI", name: "Nifty 50", market: "India", groww: "NSE-NIFTY" },
  { ...us, symbol: "^GSPC", name: "S&P 500", market: "US" },
  { symbol: "^N225", name: "Nikkei 225", market: "Japan", zone: "Asia/Tokyo", open: "09:00", close: "15:30" },
  { symbol: "^HSI", name: "Hang Seng", market: "Hong Kong", zone: "Asia/Hong_Kong", open: "09:30", close: "16:00" },
  { symbol: "BZ=F", name: "Brent crude", market: "Commodities", zone: "America/New_York", open: "00:00", close: "18:00", currency: "USD", utcDate: true },
  { symbol: "INR=X", name: "USD / INR", market: "FX", zone: "Europe/London", open: "00:00", close: "23:59", currency: "INR", utcDate: true },
];

export const instruments = [...assets, ...benchmarks];

function listings(market, rows) {
  return rows.map(([symbol, name, options = {}]) => ({
    ...market, symbol, name, ticker: symbol.split(/[.=^-]/).filter(Boolean)[0], aliases: [name], ...options,
  }));
}

const indiaStocks = [
  ...listings(india, [
    ["SBIN.NS", "State Bank of India"], ["ICICIBANK.NS", "ICICI Bank"], ["AXISBANK.NS", "Axis Bank"],
    ["KOTAKBANK.NS", "Kotak Mahindra Bank"], ["BHARTIARTL.NS", "Bharti Airtel"], ["LT.NS", "Larsen & Toubro"],
    ["MARUTI.NS", "Maruti Suzuki"], ["M&M.NS", "Mahindra & Mahindra"], ["TATASTEEL.NS", "Tata Steel"],
    ["HINDALCO.NS", "Hindalco"], ["JSWSTEEL.NS", "JSW Steel"], ["SUNPHARMA.NS", "Sun Pharma"],
    ["CIPLA.NS", "Cipla"], ["DRREDDY.NS", "Dr Reddy's Laboratories"], ["POWERGRID.NS", "Power Grid"],
    ["NTPC.NS", "NTPC"], ["ONGC.NS", "ONGC"], ["WIPRO.NS", "Wipro"], ["HCLTECH.NS", "HCLTech"],
    ["TECHM.NS", "Tech Mahindra"], ["TITAN.NS", "Titan Company"], ["ASIANPAINT.NS", "Asian Paints"],
    ["EICHERMOT.NS", "Eicher Motors"], ["BAJAJ-AUTO.NS", "Bajaj Auto", { ticker: "BAJAJ-AUTO" }], ["HINDUNILVR.NS", "Hindustan Unilever"],
    ["NESTLEIND.NS", "Nestlé India"], ["ETERNAL.NS", "Eternal", { aliases: ["Eternal stock", "Zomato stock"] }],
    ["NIFTYBEES.NS", "Nippon India Nifty 50 ETF"], ["GOLDBEES.NS", "Nippon India Gold ETF"],
  ]).map((asset) => ({ ...asset, groww: `NSE-${asset.ticker}` })),
  ...listings({ ...india, exchange: "BSE", benchmark: "^BSESN" }, [
    ["RELIANCE.BO", "Reliance Industries"], ["TCS.BO", "Tata Consultancy Services"],
    ["SBIN.BO", "State Bank of India"], ["INFY.BO", "Infosys"], ["HDFCBANK.BO", "HDFC Bank"],
  ]),
];

const globalStocks = [
  ...listings(us, [
    ["AMZN", "Amazon"], ["GOOGL", "Alphabet", { aliases: ["Alphabet", "Google"] }], ["META", "Meta Platforms"],
    ["TSLA", "Tesla"], ["AMD", "Advanced Micro Devices"], ["AVGO", "Broadcom"], ["PLTR", "Palantir"],
    ["NFLX", "Netflix"], ["JPM", "JPMorgan Chase"], ["BAC", "Bank of America"], ["WMT", "Walmart"],
    ["KO", "Coca-Cola"], ["DIS", "Walt Disney"], ["ORCL", "Oracle"], ["INTC", "Intel"], ["UBER", "Uber"],
    ["COST", "Costco"], ["CRM", "Salesforce"], ["SPY", "S&P 500 ETF"], ["QQQ", "Nasdaq 100 ETF"],
    ["IWM", "Russell 2000 ETF"], ["GLD", "SPDR Gold Shares"], ["SLV", "iShares Silver Trust"],
  ]),
  ...listings(canada, [["SHOP.TO", "Shopify"], ["RY.TO", "Royal Bank of Canada"], ["TD.TO", "Toronto-Dominion Bank"], ["ENB.TO", "Enbridge"]]),
  ...listings(london, [["SHEL.L", "Shell"], ["AZN.L", "AstraZeneca"], ["HSBA.L", "HSBC"], ["LSEG.L", "London Stock Exchange Group"]]),
  ...listings(xetra, [["SAP.DE", "SAP"], ["SIE.DE", "Siemens"], ["ALV.DE", "Allianz"], ["DTE.DE", "Deutsche Telekom"]]),
  ...listings(paris, [["MC.PA", "LVMH"], ["AIR.PA", "Airbus"], ["TTE.PA", "TotalEnergies"]]),
  ...listings(amsterdam, [["ASML.AS", "ASML"]]),
  ...listings(tokyo, [["7203.T", "Toyota Motor"], ["6758.T", "Sony Group"], ["9984.T", "SoftBank Group"], ["8035.T", "Tokyo Electron"]]),
  ...listings(hongKong, [["0700.HK", "Tencent"], ["9988.HK", "Alibaba"], ["3690.HK", "Meituan"]]),
  ...listings(sydney, [["BHP.AX", "BHP Group"], ["CBA.AX", "Commonwealth Bank"], ["CSL.AX", "CSL"]]),
  ...listings(seoul, [["005930.KS", "Samsung Electronics"], ["000660.KS", "SK Hynix"]]),
];

const indices = [
  benchmarks[0], { ...benchmarks[1], exchange: "US index" },
  ...listings(india, [["^NSEBANK", "Nifty Bank"], ["^BSESN", "Sensex", { exchange: "BSE" }]]),
  ...listings(us, [["^IXIC", "Nasdaq Composite"], ["^DJI", "Dow Jones Industrial Average"], ["^RUT", "Russell 2000"]]),
  ...listings(canada, [["^GSPTSE", "S&P/TSX Composite"]]),
  ...listings(london, [["^FTSE", "FTSE 100", { currency: null }]]),
  ...listings(xetra, [["^GDAXI", "DAX"]]),
  ...listings(paris, [["^FCHI", "CAC 40"]]), ...listings(amsterdam, [["^AEX", "AEX"]]),
  ...listings(tokyo, [["^N225", "Nikkei 225"]]), ...listings(hongKong, [["^HSI", "Hang Seng"]]),
  ...listings(sydney, [["^AXJO", "ASX 200"]]), ...listings(seoul, [["^KS11", "KOSPI"]]),
].map((item) => ({ ...item, ticker: item.symbol.replace(/^\^/, ""), market: "Indices", currency: null,
  chartOnly: true, aliases: [item.name], benchmark: item.symbol }));

const currencies = listings(forex, [
  ["INR=X", "US dollar / Indian rupee", { ticker: "USD/INR", currency: "INR" }],
  ["EURUSD=X", "Euro / US dollar", { ticker: "EUR/USD", currency: "USD" }],
  ["GBPUSD=X", "British pound / US dollar", { ticker: "GBP/USD", currency: "USD" }],
  ["JPY=X", "US dollar / Japanese yen", { ticker: "USD/JPY", currency: "JPY" }],
  ["AUDUSD=X", "Australian dollar / US dollar", { ticker: "AUD/USD", currency: "USD" }],
  ["CAD=X", "US dollar / Canadian dollar", { ticker: "USD/CAD", currency: "CAD" }],
  ["EURINR=X", "Euro / Indian rupee", { ticker: "EUR/INR", currency: "INR" }],
  ["GBPINR=X", "British pound / Indian rupee", { ticker: "GBP/INR", currency: "INR" }],
]);

export const marketGroups = ["India", "US", "Canada", "Europe", "Asia-Pacific", "Crypto", "Indices", "Forex", "Commodities"];
export const directory = [
  ...assets.filter((asset) => asset.market === "India"), ...indiaStocks,
  ...assets.filter((asset) => asset.market === "US"), ...globalStocks,
  ...assets.filter((asset) => asset.market === "Crypto"),
  ...listings({ ...crypto, benchmark: "BTC-USD" }, [
    ["SOL-USD", "Solana"], ["XRP-USD", "XRP"], ["ADA-USD", "Cardano"], ["DOGE-USD", "Dogecoin"],
    ["AVAX-USD", "Avalanche"], ["LINK-USD", "Chainlink"], ["LTC-USD", "Litecoin"], ["BCH-USD", "Bitcoin Cash"],
    ["DOT-USD", "Polkadot"],
  ]),
  ...indices, ...currencies,
  ...listings(futures, [["GC=F", "Gold futures", { aliases: ["Gold futures", "Gold"] }], ["SI=F", "Silver futures"], ["CL=F", "WTI crude oil futures"],
    ["BZ=F", "Brent crude futures"], ["NG=F", "Natural gas futures"], ["HG=F", "Copper futures"], ["ZW=F", "Wheat futures"]]),
];
export const listedBySymbol = new Map(directory.map((asset) => [asset.symbol, asset]));
export const bySymbol = new Map([...directory, ...benchmarks].map((instrument) => [instrument.symbol, instrument]));

export function assetInfo({ symbol, ticker, name, market, exchange, currency, benchmark, chartOnly = false }) {
  return { symbol, ticker: ticker ?? symbol, name, market, exchange: exchange ?? market, currency: currency ?? null, benchmark, chartOnly };
}
