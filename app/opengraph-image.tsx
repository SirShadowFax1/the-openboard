import { ImageResponse } from "next/og";

export const alt = "The OpenBoard: rated chess, real opponents";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const NIGHT = "#0b0c0e";
const FG = "#f2eee6";
const FG2 = "#a9a59d";
const GOLD = "#e3b55b";
const LINE = "rgba(255,255,255,0.05)";

const LABELS = ["Live matchmaking", "Elo", "Real-time leaderboard", "3D mode"];

export default function Image() {
  const cell = 630 / 8;
  const squares = Array.from({ length: 64 }, (_, i) => i);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: NIGHT,
          color: FG,
        }}
      >
        {/* Faint 8x8 board on the right. */}
        <div
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            width: 630,
            height: 630,
            display: "flex",
            flexWrap: "wrap",
          }}
        >
          {squares.map((i) => {
            const dark = (Math.floor(i / 8) + (i % 8)) % 2 === 1;
            return (
              <div
                key={i}
                style={{
                  width: cell,
                  height: cell,
                  background: dark ? LINE : "transparent",
                }}
              />
            );
          })}
        </div>
        {/* Fade the board into the background so the text stays clean. */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            background: "linear-gradient(90deg, #0b0c0e 38%, rgba(11,12,14,0.2) 100%)",
          }}
        />
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            height: "100%",
            padding: "72px 80px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <svg width="76" height="76" viewBox="0 0 24 24" fill="none">
              <rect x="1.5" y="1.5" width="9.75" height="9.75" rx="2.4" fill={FG} />
              <rect x="12.75" y="12.75" width="9.75" height="9.75" rx="2.4" fill={FG} />
              <rect x="12.75" y="1.5" width="9.75" height="9.75" rx="2.4" fill={GOLD} />
              <rect x="2.25" y="13.5" width="8.25" height="8.25" rx="1.9" stroke={FG} strokeWidth="1.5" />
            </svg>
            <div style={{ marginLeft: 24, fontSize: 44, fontWeight: 700, letterSpacing: "-0.03em" }}>
              The OpenBoard
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                fontSize: 96,
                fontWeight: 700,
                lineHeight: 1,
                letterSpacing: "-0.045em",
                maxWidth: 820,
              }}
            >
              Rated chess, real opponents
            </div>
            <div style={{ marginTop: 28, fontSize: 30, color: FG2, maxWidth: 760 }}>
              Server-side clocks, instant Elo and eight titles to earn.
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", fontFamily: "monospace", fontSize: 22, color: FG2 }}>
            {LABELS.map((label, i) => (
              <div key={label} style={{ display: "flex", alignItems: "center" }}>
                {i > 0 ? <div style={{ margin: "0 16px", color: GOLD }}>·</div> : null}
                <div>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
