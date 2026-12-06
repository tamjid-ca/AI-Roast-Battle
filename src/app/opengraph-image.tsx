import { ImageResponse } from "next/og";

export const alt =
  "AI Roast Battle — Dark-Mode Social Arena for AI Roasts & Battles";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background:
            "radial-gradient(circle at 85% 15%, rgba(249,115,22,0.28), transparent 45%), #09090b",
          color: "#fafafa",
          padding: "64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            fontSize: "24px",
            fontWeight: 700,
            color: "#fb923c",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          <span>AI ROAST BATTLE</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.02em",
            }}
          >
            Get Roasted by AI. Settle It in the Arena.
          </div>
          <div
            style={{
              fontSize: "28px",
              color: "#a1a1aa",
              lineHeight: 1.35,
            }}
          >
            1v1 Battles · Roast Roulette · Group Roasts (4–8) · Seasonal Ranks
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255,255,255,0.12)",
            paddingTop: "24px",
            fontSize: "22px",
            color: "#d4d4d8",
          }}
        >
          <span>Fire +10 · Mid +2 · Trash -2</span>
          <span style={{ color: "#fb923c" }}>Dark Arena · Season 1 Live</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
