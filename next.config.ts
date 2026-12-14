import type { NextConfig } from "next";
import path from "path";
import { withSentryConfig } from "@sentry/nextjs";

const isDev = process.env.NODE_ENV === "development";

// Content Security Policy.
//
// Honest scope: 'unsafe-inline' on script-src is unavoidable without moving to
// nonce-based CSP in middleware (Next's RSC hydration payload and the chart /
// DnD libraries all inject inline script and style). So this does NOT stop an
// injected inline <script>. What it does buy, and the reason it's worth having:
//
//   - script-src 'self'  → an injected <script src="//evil.com"> won't load
//   - connect-src        → exfiltration to an attacker's host is blocked
//   - form-action 'self' → a planted <form> can't POST credentials offsite
//   - base-uri 'self'    → blocks <base> tag hijacking of every relative URL
//   - object-src 'none'  → no Flash/embed vectors
//   - frame-ancestors    → clickjacking (also covered by X-Frame-Options)
//
// img-src allows any https host because product photos are served from the
// client's own domain today and will move to an OSS/CDN domain later; keeping
// it broad avoids silently breaking catalog images on a domain change.
// 3D model previews (<model-viewer>) fetch .glb files, which is connect-src,
// not img-src. Allowed: the OSS/CDN bucket that dashboard uploads land in, and
// komibright's own site, where its imported scans live. Named hosts rather
// than `https:`, so connect-src still blocks exfiltration. blob: because
// three.js unpacks a .glb's embedded textures into blob: URLs and fetches
// them — without it every model renders untextured white. A blob: URL is
// created by the page itself, so it opens no route offsite.
const assetOrigin = (() => {
  try {
    return process.env.ASSET_BASE_URL ? new URL(process.env.ASSET_BASE_URL).origin : "";
  } catch {
    return "";
  }
})();
const MODEL_HOSTS = [
  assetOrigin,
  "https://komibright.steez.digital",
  "https://komibright.com",
  "https://www.komibright.com",
]
  .filter(Boolean)
  .join(" ");

const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' https:",
  "font-src 'self' data:",
  // ws: is the Turbopack HMR socket — dev only.
  // *.sentry.io is Sentry's error-reporting ingest endpoint.
  `connect-src 'self' blob: https://*.sentry.io ${MODEL_HOSTS}${isDev ? " ws: http://localhost:*" : ""}`,
  "frame-src 'self' https://kawada.steez.digital",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const KAWADA_LIVE_CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' blob: https://kawada.steez.digital https://*.sentry.io${isDev ? " ws: http://localhost:*" : ""}`,
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const KAWADA_FRAME_HEADERS = [
  { key: "Content-Security-Policy", value: KAWADA_LIVE_CSP },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
];

const KOMIBRIGHT_FRAME_HEADERS = [
  { key: "Content-Security-Policy", value: KAWADA_LIVE_CSP.replaceAll("https://kawada.steez.digital", "https://komibright.steez.digital") },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  turbopack: {
    root: path.resolve(__dirname),
  },
  // ali-oss's urllib dependency has an optional lazy require('proxy-agent')
  // that Turbopack tries to statically resolve and fails on. Externalizing
  // keeps it as a plain Node require at runtime instead of being bundled.
  // ali-oss: urllib's lazy require('proxy-agent') breaks Turbopack bundling.
  // geoip-lite: reads a bundled binary MaxMind DB from disk at runtime.
  serverExternalPackages: ["ali-oss", "geoip-lite"],
  async headers() {
    return [
      { source: "/(.*)", headers: SECURITY_HEADERS },
      { source: "/:lang(en|zh|es)/:path*", headers: KAWADA_FRAME_HEADERS },
      { source: "/api/kawada-live/:path*", headers: KAWADA_FRAME_HEADERS },
      { source: "/api/komibright-live/:path*", headers: KOMIBRIGHT_FRAME_HEADERS },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "steez",
  project: "javascript-nextjs",
  silent: true,
  // No source-map upload token configured yet — skip uploading to keep
  // builds from failing; stack traces will just show minified names.
  sourcemaps: { disable: true },
});
