import { ImageResponse } from "next/og";
import { LOGO_ICON } from "../lib/logo";

export const alt = "Tailwatch: which Solana tokens are real?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const pill = (label, color) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        border: `3px solid ${color}`,
        color,
        borderRadius: 999,
        padding: "10px 26px",
        fontSize: 30,
        marginRight: 18,
      }}
    >
      <div style={{ width: 16, height: 16, borderRadius: 999, background: color, marginRight: 14 }} />
      {label}
    </div>
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          background: "#0c1014",
          padding: "0 80px",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_ICON} width={300} height={300} alt="" />
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 64 }}>
          <div style={{ fontSize: 110, color: "#f5f7fa", fontWeight: 700, letterSpacing: -2 }}>tailwatch</div>
          <div style={{ fontSize: 40, color: "#cbd5e1", marginTop: 8 }}>
            Spot which Solana tokens are real before you buy.
          </div>
          <div style={{ display: "flex", marginTop: 36 }}>
            {pill("Low risk", "#34d399")}
            {pill("Caution", "#fbbf24")}
            {pill("High risk", "#f43f5e")}
          </div>
          <div style={{ fontSize: 26, color: "#94a3b8", marginTop: 36 }}>Data by CoinGecko API</div>
        </div>
      </div>
    ),
    { ...size }
  );
    }
