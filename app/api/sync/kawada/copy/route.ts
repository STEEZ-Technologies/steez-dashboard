import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import groupMap from "@/lib/kawada-copy-group-map.json";

export const runtime = "nodejs";

type CopyInput = {
  page: string;
  language: string;
  position: number;
  text: string;
  baseText: string | null;
};

function authorized(request: Request) {
  const secret = process.env.KAWADA_COPY_SYNC_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !supplied || secret.length !== supplied.length) return false;
  return timingSafeEqual(Buffer.from(secret), Buffer.from(supplied));
}

function validCopy(value: unknown): value is CopyInput {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.page === "string" && /^[a-z0-9-]{1,48}$/.test(row.page)
    && ["en", "zh", "es"].includes(String(row.language))
    && Number.isInteger(row.position) && Number(row.position) >= 0 && Number(row.position) <= 1000
    && typeof row.text === "string" && row.text.length <= 10000
    && (row.baseText === null || typeof row.baseText === "string");
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const tenant = await prisma.tenant.findUnique({ where: { slug: "kawada" }, select: { id: true, websiteCopyBaseline: true } });
  if (!tenant) return Response.json({ error: "Kawada workspace not found" }, { status: 404 });
  const [rows, revisions] = await Promise.all([prisma.websiteCopy.findMany({
    where: { tenantId: tenant.id },
    orderBy: [{ page: "asc" }, { language: "asc" }, { position: "asc" }],
    select: { page: true, language: true, position: true, text: true, version: true },
  }), prisma.websiteCopyRevision.findMany({
    where: { tenantId: tenant.id }, orderBy: { version: "asc" },
    select: { page: true, language: true, position: true, before: true },
  })]);
  const knownBaseline = tenant.websiteCopyBaseline && typeof tenant.websiteCopyBaseline === "object"
    ? tenant.websiteCopyBaseline as Record<string, string> : {};
  const initial = new Map<string, string>();
  for (const revision of revisions) {
    const key = `${revision.page}/${revision.language}/${revision.position}`;
    if (!initial.has(key) && revision.before !== null) initial.set(key, revision.before);
  }
  return Response.json({ rows: rows.map(row => {
    const key = `${row.page}/${row.language}/${row.position}`;
    const indexes = groupMap[`${row.page}/${row.language}` as keyof typeof groupMap]?.[String(row.position) as keyof (typeof groupMap)[keyof typeof groupMap]];
    return { ...row, baseText: knownBaseline[key] ?? initial.get(key) ?? row.text, groupIndexes: indexes ?? [row.position] };
  }), groupMap }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  let body: { rows?: unknown; builtAt?: unknown; unmappedCount?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!Array.isArray(body.rows) || body.rows.length > 5000 || !body.rows.every(validCopy)
    || (body.builtAt !== undefined && typeof body.builtAt !== "string")
    || (body.unmappedCount !== undefined && (!Number.isInteger(body.unmappedCount) || Number(body.unmappedCount) < 0))) {
    return Response.json({ error: "Invalid website copy snapshot" }, { status: 400 });
  }
  const builtAt = typeof body.builtAt === "string" ? new Date(body.builtAt) : new Date();
  if (!Number.isFinite(builtAt.getTime())) return Response.json({ error: "Invalid build timestamp" }, { status: 400 });

  const tenant = await prisma.tenant.findUnique({ where: { slug: "kawada" }, select: { id: true, websiteCopyBaseline: true } });
  if (!tenant) return Response.json({ error: "Kawada workspace not found" }, { status: 404 });
  const rows = body.rows as CopyInput[];
  const conflicts: Array<Pick<CopyInput, "page" | "language" | "position">> = [];
  const canonical: Array<Pick<CopyInput, "page" | "language" | "position"> & { text: string }> = [];
  const baseline = tenant.websiteCopyBaseline && typeof tenant.websiteCopyBaseline === "object"
    ? { ...(tenant.websiteCopyBaseline as Record<string, string>) } : {};
  const revisions = await prisma.websiteCopyRevision.findMany({
    where: { tenantId: tenant.id }, orderBy: { version: "asc" },
    select: { page: true, language: true, position: true, before: true },
  });
  const firstRevision = new Map<string, string>();
  for (const revision of revisions) {
    const key = `${revision.page}/${revision.language}/${revision.position}`;
    if (!firstRevision.has(key) && revision.before !== null) firstRevision.set(key, revision.before);
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.websiteCopy.findMany({ where: { tenantId: tenant.id } });
    const byField = new Map(existing.map(row => [`${row.page}/${row.language}/${row.position}`, row]));
    for (const input of rows) {
      const key = { tenantId: tenant.id, page: input.page, language: input.language, position: input.position };
      const current = byField.get(`${input.page}/${input.language}/${input.position}`);
      if (!current) continue;
      const fieldKey = `${input.page}/${input.language}/${input.position}`;
      const baseText = input.baseText ?? baseline[fieldKey] ?? firstRevision.get(fieldKey) ?? current.text;

      if (input.text === current.text) {
        baseline[fieldKey] = input.text;
        canonical.push({ page: input.page, language: input.language, position: input.position, text: current.text });
      } else if (input.text === baseText) {
        // Dashboard changed this field after last shared version. Keep it;
        // the site build applies canonical text back to the published page.
        canonical.push({ page: input.page, language: input.language, position: input.position, text: current.text });
      } else if (current.text === baseText) {
        const version = current.version + 1;
        await tx.websiteCopy.update({
          where: { tenantId_page_language_position: key },
          data: { text: input.text, version },
        });
        await tx.websiteCopyRevision.create({
          data: {
            ...key, version, action: "siteSync", before: current.text, after: input.text,
            userEmail: "Kawada website build",
          },
        });
        baseline[fieldKey] = input.text;
        canonical.push({ page: input.page, language: input.language, position: input.position, text: input.text });
      } else {
        conflicts.push({ page: input.page, language: input.language, position: input.position });
        canonical.push({ page: input.page, language: input.language, position: input.position, text: current.text });
      }
    }

    await tx.tenant.update({
      where: { id: tenant.id },
      data: {
        websiteCopySyncedAt: new Date(),
        websiteCopyDeployedAt: builtAt,
        websiteCopyConflictCount: conflicts.length,
        websiteCopyUnmappedCount: Number(body.unmappedCount ?? 0),
        websiteCopyBaseline: baseline,
      },
    });
  }, { timeout: 30000 });

  return Response.json({
    rows: canonical,
    groupMap,
    conflicts,
    unmappedCount: Number(body.unmappedCount ?? 0),
    syncedAt: new Date().toISOString(),
  });
}
