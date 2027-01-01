"use client";

import * as React from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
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
          background: "#010101",
          color: "#f4f4f5",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <div style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <p style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>Something went wrong</p>
          <p style={{ fontSize: 12, lineHeight: 1.6, color: "#9ca3af", marginTop: 8 }}>
            The app could not load this page. Try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 12,
              height: 32,
              padding: "0 12px",
              borderRadius: 8,
              border: "none",
              background: "#c8ff4d",
              color: "#000",
              fontSize: 12,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
