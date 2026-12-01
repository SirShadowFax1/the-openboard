import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0b0c0e",
        }}
      >
        <svg width="124" height="124" viewBox="0 0 24 24" fill="none">
          <rect x="1.5" y="1.5" width="9.75" height="9.75" rx="2.4" fill="#f2eee6" />
          <rect x="12.75" y="12.75" width="9.75" height="9.75" rx="2.4" fill="#f2eee6" />
          <rect x="12.75" y="1.5" width="9.75" height="9.75" rx="2.4" fill="#e3b55b" />
          <rect x="2.25" y="13.5" width="8.25" height="8.25" rx="1.9" stroke="#f2eee6" strokeWidth="1.5" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
