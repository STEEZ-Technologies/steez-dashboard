import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getTenantFromSession } from "@/lib/tenant";

export const dynamic = "force-dynamic";

const ORIGIN = "https://komibright.steez.digital";
const PREFIX = "/api/komibright-live";
const FILE_EXT = /\.[a-z0-9]{1,10}$/i;

const ASSET_PREFIXES = "(?:_next|video|videos|images|frames|models|fonts|media|brand|audio)";

function rewriteText(value: string) {
  return value
    .replace(
      new RegExp(`(?<!\\/api\\/komibright-live)(?<![a-z0-9._-])\\/(?=${ASSET_PREFIXES}\\/)`, "gi"),
      `${PREFIX}/`,
    )
    .replace(/((?:src|href|poster|action)=["'])\/(?!\/|api\/komibright-live\/)/gi, `$1${PREFIX}/`)
    .replace(/url\((["']?)\/(?!\/|api\/komibright-live\/)/gi, `url($1${PREFIX}/`);
}

export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const actor = await getTenantFromSession();
  const tenant = await prisma.tenant.findUnique({ where: { id: actor.tenantId }, select: { slug: true } });
  if (tenant?.slug !== "komibright") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const segments = (await params).path ?? [];
  if (segments.some(segment => !segment || segment === "." || segment === ".." || segment.includes("\\"))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const rawPath = `/${segments.join("/")}`;
  const upstreamPath = !segments.length || !FILE_EXT.test(segments.at(-1)!) ? `${rawPath.replace(/\/$/, "")}/` : rawPath;
  const url = new URL(request.url);
  const headers = new Headers();
  const range = request.headers.get("range");
  if (range) headers.set("range", range);
  const upstream = await fetch(`${ORIGIN}${upstreamPath}${url.search}`, {
    headers, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(20000),
  });
  if (upstream.status >= 300 && upstream.status < 400) {
    const location = upstream.headers.get("location");
    if (!location) return new Response(null, { status: 502 });
    const target = new URL(location, ORIGIN);
    if (target.origin !== ORIGIN) return new Response(null, { status: 502 });
    return NextResponse.redirect(new URL(`${PREFIX}${target.pathname}${target.search}`, request.url));
  }
  const type = upstream.headers.get("content-type") ?? "application/octet-stream";
  const responseHeaders = new Headers({ "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
  for (const name of ["content-range", "accept-ranges", "content-length"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  if (type.includes("text/html")) {
    responseHeaders.delete("content-length");
    const html = rewriteText(await upstream.text()).replace(/<head([^>]*)>/i,
      `<head$1><base href="${PREFIX}/"><script>globalThis.TURBOPACK_CHUNK_BASE_PATH="${PREFIX}/_next/";</script>`);
    return new Response(html, { status: upstream.status, headers: responseHeaders });
  }
  if (type.includes("text/css") || type.includes("javascript")) {
    responseHeaders.delete("content-length");
    return new Response(rewriteText(await upstream.text()), { status: upstream.status, headers: responseHeaders });
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}
