import { ImageResponse } from "next/og";
import { BRAND_PRIMARY } from "@/lib/site-metadata";

export const size = {
  width: 32,
  height: 32,
};

export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BRAND_PRIMARY,
          borderRadius: 7,
        }}
      >
        <svg
          width="20"
          height="20"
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
    ),
    size,
  );
}
