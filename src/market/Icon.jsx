const paths = {
  brand: <><path d="M4 17V8M10 17V3M16 17v-7M22 17V5" /><path d="M2 11h4m2-4h4m2 6h4m2-5h4" /></>,
  overview: <><path d="M3 4h8v7H3zm10 0h8v7h-8zM3 13h8v7H3zm10 0h8v7h-8z" /></>,
  wallet: <><path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2M3 7h15" /><path d="M15 9h7v7h-7a3.5 3.5 0 0 1 0-7z" /><path d="M16 12.5h.01" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5" /></>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.7 8a7 7 0 0 1 11.6-2l2.7 3M4 15l2.7 3A7 7 0 0 0 18.3 16" /></>,
  arrow: <path d="M6 18 18 6M9 6h9v9" />,
  trend: <path d="m3 17 6-6 4 4 8-9m-5 0h5v5" />,
  down: <path d="m3 7 6 6 4-4 8 9m-5 0h5v-5" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 1.5" /></>,
  bolt: <path d="m13 2-9 12h7l-1 8 10-12h-7z" />,
  check: <path d="m5 12 4 4L19 6" />,
  minus: <path d="M6 12h12" />,
  plus: <path d="M6 12h12m-6-6v12" />,
  search: <><circle cx="10.6" cy="10.6" r="5.6" /><path d="m15 15 4 4" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z" /></>,
  warning: <><path d="M12 3 2.5 20h19zM12 9v4m0 3h.01" /></>,
  chart: <><path d="M4 4v16h16M8 13l4-4 4 3 4-6" /></>,
  news: <><path d="M5 4h14v16H5zM8 8h8m-8 4h8m-8 4h5" /></>,
};

export default function Icon({ name, size = 18, className }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
