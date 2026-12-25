import { ImageResponse } from "next/og";
import {
  BRAND_PRIMARY,
  SITE_NAME,
  SITE_OG_ALT,
  THEME_COLOR_LIGHT,
} from "@/lib/site-metadata";

export const alt = SITE_OG_ALT;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const STATUS_CHIPS = [
  { label: "Open", dot: "#667085", bg: "#f3f4f6", color: "#344054" },
  { label: "In progress", dot: "#1d4ed8", bg: "#ecf2fd", color: "#1e40af" },
  { label: "Ready for QA", dot: "#b86e09", bg: "#fbf6e8", color: "#6b5314" },
  { label: "Resolved", dot: "#1f8a4c", bg: "#e8f6ee", color: "#14532d" },
];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: THEME_COLOR_LIGHT,
          padding: 48,
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: 16,
            padding: 56,
          }}
        >
          {/* Top brand bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 12,
                  background: BRAND_PRIMARY,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 64 64"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M16 10h19.5c9.8 0 16.5 5.8 16.5 14.8 0 6.6-3.7 11.6-9.6 13.6L53 54h-10.7l-9.4-12.1H25.2V54H16V10zm9.2 8.2v13.8h9.2c5.2 0 8.2-2.5 8.2-6.9 0-4.4-3-6.9-8.2-6.9h-9.2z"
                    fill="#FFFFFF"
                  />
                </svg>
              </div>
              <span
                style={{
                  fontSize: 32,
                  fontWeight: 700,
                  color: "#1a2029",
                  letterSpacing: "-0.02em",
                }}
              >
                {SITE_NAME}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "8px 16px",
                borderRadius: 6,
                background: "#f4f5f7",
                border: "1px solid #e5e7eb",
                fontSize: 18,
                fontWeight: 500,
                color: "#596579",
              }}
            >
              Internal workspace
            </div>
          </div>

          {/* Center headline */}
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div
              style={{
                fontSize: 56,
                fontWeight: 700,
                lineHeight: 1.12,
                color: "#1a2029",
                letterSpacing: "-0.03em",
                maxWidth: 920,
              }}
            >
              Issue tracking &amp; project workspace
            </div>
            <div
              style={{
                fontSize: 26,
                fontWeight: 400,
                lineHeight: 1.4,
                color: "#596579",
                maxWidth: 880,
              }}
            >
              Backlog, sprints, board, QA test cases, and team intake in one
              shared workspace for testers, developers, and PMs.
            </div>
          </div>

          {/* Bottom status row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: 28,
              borderTop: "1px solid #e5e7eb",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {STATUS_CHIPS.map((chip) => (
                <div
                  key={chip.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "8px 14px",
                    borderRadius: 6,
                    background: chip.bg,
                    fontSize: 18,
                    fontWeight: 600,
                    color: chip.color,
                  }}
                >
                  <div
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      background: chip.dot,
                    }}
                  />
                  <span>{chip.label}</span>
                </div>
              ))}
            </div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 500,
                color: "#667085",
              }}
            >
              QA · Dev · PM
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
