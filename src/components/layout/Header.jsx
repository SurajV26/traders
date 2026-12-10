import { useEffect, useState } from "react";

import LiveDot from "../ui/LiveDot";

import { C } from "../../utils/constants";

function Header({
  page,
  setPage,
  btcPrice,
  fearGreed,
}) {
  const [time, setTime] = useState(
    new Date()
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <nav
      style={{
        background: C.bg1,

        borderBottom: `1px solid ${C.border}`,

        height: 56,

        padding: "0 20px",

        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",

        position: "sticky",
        top: 0,

        zIndex: 100,
      }}
    >
      {/* LEFT */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 20,
        }}
      >
        {/* LOGO */}
        <button
          className="btn"
          onClick={() =>
            setPage("home")
          }
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,

              borderRadius: 8,

              background: `linear-gradient(135deg, ${C.cyan}, ${C.purple})`,

              display: "flex",
              alignItems: "center",
              justifyContent: "center",

              fontSize: 14,
              fontWeight: 900,

              color: "#fff",
            }}
          >
            A
          </div>

          <span
            style={{
              fontSize: 15,
              fontWeight: 800,

              letterSpacing: "0.04em",

              color: C.text,
            }}
          >
            AXIOM
            <span
              style={{
                color: C.cyan,
              }}
            >
              AI
            </span>
          </span>
        </button>

        {/* NAVIGATION */}
        <div
          style={{
            display: "flex",
            gap: 6,
          }}
        >
          {[
            "home",
            "crypto",
            "india",
          ].map((tab) => {
            const active =
              page === tab;

            return (
              <button
                key={tab}
                className="btn"
                onClick={() =>
                  setPage(tab)
                }
                style={{
                  padding: "6px 14px",

                  borderRadius: 8,

                  fontSize: 11,
                  fontWeight: 700,

                  letterSpacing:
                    "0.05em",

                  textTransform:
                    "uppercase",

                  color: active
                    ? C.cyan
                    : C.textMuted,

                  background: active
                    ? C.cyanDim
                    : "transparent",

                  border: `1px solid ${
                    active
                      ? `${C.cyan}33`
                      : "transparent"
                  }`,
                }}
              >
                {tab === "home"
                  ? "HOME"
                  : tab === "crypto"
                  ? "CRYPTO AI"
                  : "INDIA AI"}
              </button>
            );
          })}
        </div>
      </div>

      {/* RIGHT */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
        }}
      >
        {/* BTC */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,

            padding: "5px 10px",

            background: C.cyanDim,

            border: `1px solid ${C.cyan}33`,

            borderRadius: 8,
          }}
        >
          <span
            style={{
              fontSize: 10,
              color: C.textMuted,
            }}
          >
            BTC
          </span>

          <span
            className="mono"
            style={{
              fontSize: 13,
              fontWeight: 700,

              color: C.cyan,
            }}
          >
            $
            {btcPrice?.toLocaleString?.() ||
              "0"}
          </span>

          <LiveDot color={C.green} />
        </div>

        {/* FEAR GREED */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,

            padding: "5px 10px",

            background:
              fearGreed > 55
                ? C.greenDim
                : fearGreed > 40
                ? C.amberDim
                : C.redDim,

            border: `1px solid ${
              fearGreed > 55
                ? C.green
                : fearGreed > 40
                ? C.amber
                : C.red
            }33`,

            borderRadius: 8,
          }}
        >
          <span
            style={{
              fontSize: 10,
              color: C.textMuted,
            }}
          >
            FEAR
          </span>

          <span
            className="mono"
            style={{
              fontSize: 13,
              fontWeight: 700,

              color:
                fearGreed > 55
                  ? C.green
                  : fearGreed > 40
                  ? C.amber
                  : C.red,
            }}
          >
            {fearGreed}
          </span>
        </div>

        {/* TIME */}
        <span
          className="mono"
          style={{
            fontSize: 11,
            color: C.textDim,
          }}
        >
          {time.toLocaleTimeString()}
        </span>
      </div>
    </nav>
  );
}

export default Header;