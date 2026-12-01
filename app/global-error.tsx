"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0b0c0e",
          color: "#f2eee6",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        }}
      >
        <main style={{ maxWidth: 480, padding: 24 }}>
          <p
            style={{
              margin: 0,
              fontFamily: "ui-monospace, Menlo, Consolas, monospace",
              fontSize: 12,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#ef5b55",
            }}
          >
            Error
          </p>
          <h1 style={{ margin: "16px 0 0", fontSize: 40, fontWeight: 600, letterSpacing: "-0.04em", lineHeight: 1.05 }}>
            Something went wrong
          </h1>
          <p style={{ margin: "16px 0 0", fontSize: 16, lineHeight: 1.6, color: "#a9a59d" }}>
            The site failed to load. Your games and rating are unaffected.
          </p>
          <div style={{ marginTop: 28, display: "flex", gap: 10 }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{
                height: 44,
                padding: "0 20px",
                border: 0,
                borderRadius: 10,
                background: "#e3b55b",
                color: "#121316",
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "0 3px 0 0 #8c6a24",
              }}
            >
              Try again
            </button>
            {/* A plain anchor on purpose: the router may be what failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                height: 44,
                padding: "0 20px",
                boxSizing: "border-box",
                border: "1px solid rgba(255,255,255,0.14)",
                borderRadius: 10,
                background: "#171a1f",
                color: "#f2eee6",
                fontSize: 14,
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Back to home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
