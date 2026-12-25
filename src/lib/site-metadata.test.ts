import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveSiteUrl } from "./site-metadata";

describe("resolveSiteUrl", () => {
  it("prefers AUTH_URL when configured", () => {
    const url = resolveSiteUrl({
      AUTH_URL: "https://relay.example.com",
      NEXT_PUBLIC_APP_URL: "https://other.example.com",
      VERCEL_PROJECT_PRODUCTION_URL: "prod.vercel.app",
      VERCEL_URL: "preview.vercel.app",
    });
    assert.equal(url.origin, "https://relay.example.com");
  });

  it("falls back to NEXT_PUBLIC_APP_URL when AUTH_URL is missing", () => {
    const url = resolveSiteUrl({
      NEXT_PUBLIC_APP_URL: "https://app.example.com/relay",
      VERCEL_URL: "preview.vercel.app",
    });
    assert.equal(url.origin, "https://app.example.com");
  });

  it("adds https:// to bare Vercel production and preview hosts", () => {
    assert.equal(
      resolveSiteUrl({
        VERCEL_PROJECT_PRODUCTION_URL: "relay-prod.vercel.app",
      }).origin,
      "https://relay-prod.vercel.app",
    );
    assert.equal(
      resolveSiteUrl({
        VERCEL_URL: "relay-preview-123.vercel.app",
      }).origin,
      "https://relay-preview-123.vercel.app",
    );
  });

  it("skips invalid URLs and falls back to localhost", () => {
    assert.equal(
      resolveSiteUrl({
        AUTH_URL: "http://[::1",
        NEXT_PUBLIC_APP_URL: "   ",
      }).origin,
      "http://localhost:3000",
    );
  });
});
