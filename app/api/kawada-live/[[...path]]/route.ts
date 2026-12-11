import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import assetManifest from "@/lib/kawada-preview-media.json";
import { prisma } from "@/lib/db";
import { isKawadaLivePath } from "@/lib/kawada-live-paths";
import { getTenantFromSession } from "@/lib/tenant";

export const dynamic = "force-dynamic";

const KAWADA_ORIGIN = "https://kawada.steez.digital";
const FILE_EXT_RE = /\.[a-z0-9]{1,8}$/i;

type SlotRef = {
  page: string;
  language: string;
  section: number;
  source: string;
};

const slotsByPath = new Map<string, SlotRef[]>();
for (const [key, items] of Object.entries(assetManifest)) {
  const [page, language] = key.split("/");
  for (const [section, source] of items as [number, string][]) {
    try {
      const pathname = new URL(source).pathname;
      const list = slotsByPath.get(pathname) ?? [];
      list.push({ page, language, section, source });
      slotsByPath.set(pathname, list);
    } catch {
      // Ignore malformed manifest URLs
    }
  }
}

function refererContext(request: Request): { language?: string; page?: string } {
  const referer = request.headers.get("referer");
  if (!referer) return {};
  try {
    const url = new URL(referer);
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] === "en" || parts[0] === "zh" || parts[0] === "es") {
      return { language: parts[0], page: parts[1] ?? "home" };
    }
    if (parts[0] === "website" && parts[1]) {
      return {
        language: url.searchParams.get("lang") ?? undefined,
        page: parts[1],
      };
    }
  } catch {
    // Ignore malformed referer
  }
  return {};
}

function serveBytes(
  request: Request,
  bytes: Uint8Array,
  mime: string,
  cacheControl: string,
) {
  const headers = new Headers({
    "Content-Type": mime,
    "Cache-Control": cacheControl,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  });
  const range = request.headers.get("range");
  if (range) {
    const match = /^bytes=(\d+)-(\d*)$/.exec(range);
    const start = Number(match?.[1]);
    const end = Math.min(
      Number(match?.[2] || bytes.length - 1),
      bytes.length - 1,
    );
    if (!match || start > end || start >= bytes.length) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${bytes.length}` },
      });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${bytes.length}`);
    return new Response(new Uint8Array(bytes.slice(start, end + 1)), {
      status: 206,
      headers,
    });
  }
  return new Response(new Uint8Array(bytes), { headers });
}

async function resolveMediaOverride(
  request: Request,
  tenantId: string,
  pathname: string,
) {
  const refs = slotsByPath.get(pathname);
  if (!refs?.length) return null;

  const ctx = refererContext(request);
  const candidates = refs.map((ref) => ({
    ...ref,
    id: createHash("md5")
      .update([tenantId, ref.page, ref.language, ref.section, ref.source].join("/"))
      .digest("hex"),
  }));

  const rows = await prisma.websiteMedia.findMany({
    where: {
      tenantId,
      id: { in: candidates.map((c) => c.id) },
      version: { gt: 0 },
    },
    select: {
      id: true,
      page: true,
      language: true,
      file: true,
      mime: true,
      url: true,
      version: true,
    },
    orderBy: { version: "desc" },
  });
  if (!rows.length) return null;

  const match =
    rows.find((r) => r.page === ctx.page && r.language === ctx.language) ??
    rows.find((r) => r.language === ctx.language) ??
    rows[0];

  if (match.file && match.mime) {
    return serveBytes(request, match.file, match.mime, "private, no-store");
  }

  if (match.url && match.url.startsWith("https://")) {
    const upstream = await fetch(match.url, {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (upstream.ok) {
      const buf = new Uint8Array(await upstream.arrayBuffer());
      const mime =
        upstream.headers.get("content-type") ?? "application/octet-stream";
      return serveBytes(request, buf, mime, "private, no-store");
    }
  }

  return null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path?: string[] }> },
) {
  const { tenantId } = await getTenantFromSession();
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { slug: true },
  });
  if (tenant?.slug !== "kawada") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { path: segments = [] } = await params;
  if (
    !segments.length ||
    segments.some((s) => !s || s === "." || s === ".." || s.includes("\\"))
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const rawPath = "/" + segments.join("/");
  if (!isKawadaLivePath(rawPath)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const last = segments[segments.length - 1] ?? "";
  const upstreamPath = FILE_EXT_RE.test(last) ? rawPath : `${rawPath}/`;
  const reqUrl = new URL(request.url);
  const isImmutableChunk = rawPath.startsWith("/_next/static/");

  if (!isImmutableChunk) {
    const override = await resolveMediaOverride(request, tenantId, rawPath);
    if (override) return override;
  }

  const targetUrl = `${KAWADA_ORIGIN}${upstreamPath}${reqUrl.search}`;
  const upstreamHeaders = new Headers();
  const range = request.headers.get("range");
  if (range) upstreamHeaders.set("range", range);

  const upstream = await fetch(targetUrl, {
    headers: upstreamHeaders,
    ...(isImmutableChunk
      ? { next: { revalidate: 86400 } }
      : { cache: "no-store" as const }),
    signal: AbortSignal.timeout(20000),
  });

  if (!upstream.ok && upstream.status !== 206) {
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("content-type") ?? "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  const contentType = upstream.headers.get("content-type") ?? "";

  if (contentType.includes("text/html")) {
    let html = await upstream.text();
    // Rewrite _next and brand asset prefixes to stay isolated on /api/kawada-live
    html = html
      .replace(/(?<!\/api\/kawada-live)\/_next\//g, "/api/kawada-live/_next/")
      .replace(/(?<!\/api\/kawada-live)\/brand\//g, "/api/kawada-live/brand/")
      .replace(
        /<head([^>]*)>/i,
        '<head$1><script>globalThis.TURBOPACK_CHUNK_BASE_PATH="/api/kawada-live/_next/";</script>',
      );
    return new Response(html, {
      status: upstream.status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (
    contentType.includes("text/css") ||
    contentType.includes("text/plain") ||
    contentType.includes("text/x-component") ||
    rawPath.endsWith(".txt")
  ) {
    let text = await upstream.text();
    text = text
      .replace(/(?<!\/api\/kawada-live)\/_next\//g, "/api/kawada-live/_next/")
      .replace(/(?<!\/api\/kawada-live)\/brand\//g, "/api/kawada-live/brand/");
    return new Response(text, {
      status: upstream.status,
      headers: {
        "Content-Type": contentType || "text/plain; charset=utf-8",
        "Cache-Control": rawPath.startsWith("/_next/static/")
          ? "public, max-age=31536000, immutable"
          : "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const headers = new Headers();
  if (contentType) headers.set("Content-Type", contentType);
  for (const h of ["content-range", "accept-ranges"]) {
    const val = upstream.headers.get(h);
    if (val) headers.set(h, val);
  }
  const isCacheableStatic =
    isImmutableChunk ||
    rawPath.startsWith("/fonts/") ||
    rawPath.startsWith("/textures/");
  headers.set(
    "Cache-Control",
    isImmutableChunk
      ? "public, max-age=31536000, immutable"
      : isCacheableStatic
        ? "public, max-age=86400"
        : "private, no-store",
  );
  headers.set("X-Content-Type-Options", "nosniff");

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}
