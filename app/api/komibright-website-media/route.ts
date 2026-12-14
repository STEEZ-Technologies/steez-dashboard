import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/db";
import { sniffImageType } from "@/lib/image-sniff";
import { isKomibrightLanguage, isKomibrightEditablePage } from "@/lib/komibright-website";
import { getTenantFromSession } from "@/lib/tenant";
import { logAudit } from "@/lib/audit";

const MAX_BYTES = 4 * 1024 * 1024;

function savedSource(label: string) {
  try { return JSON.parse(label)?.source; } catch { return null; }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return Response.json({ error: "Invalid origin" }, { status: 403 });
  if (Number(request.headers.get("content-length")) > MAX_BYTES + 65536) return Response.json({ error: "File exceeds 4 MB" }, { status: 413 });
  const actor = await getTenantFromSession();
  const tenant = await prisma.tenant.findUnique({ where: { id: actor.tenantId }, select: { slug: true } });
  if (tenant?.slug !== "komibright") return Response.json({ error: "Forbidden" }, { status: 403 });
  const form = await request.formData();
  const page = String(form.get("page") ?? "");
  const language = String(form.get("language") ?? "");
  const section = Number(form.get("section"));
  const source = String(form.get("source") ?? "");
  const description = String(form.get("description") ?? "");
  const kind = String(form.get("kind") ?? "");
  const version = Number(form.get("version"));
  if (!isKomibrightEditablePage(page) || !isKomibrightLanguage(language)
    || !Number.isInteger(section) || section < 0 || section > 1000
    || !source || source.length > 4000 || description.length > 300 || !["image", "video"].includes(kind)) {
    return Response.json({ error: "Invalid media slot" }, { status: 400 });
  }
  const where = { tenantId: actor.tenantId, page, language, section };
  const current = await prisma.websiteMedia.findFirst({ where });
  let savedId = current?.id ?? "";
  if (String(form.get("operation")) === "reset") {
    if (!current || current.version !== version || savedSource(current.label) !== source) {
      return Response.json({ error: "Media changed. Refresh first." }, { status: 409 });
    }
    const result = await prisma.websiteMedia.updateMany({ where: { id: current.id, version }, data: { url: source, file: null, mime: null, version: 0 } });
    if (result.count !== 1) return Response.json({ error: "Media changed. Refresh first." }, { status: 409 });
  } else {
    const file = form.get("file");
    const url = String(form.get("url") ?? "").trim();
    let data: { file: Uint8Array<ArrayBuffer> | null; mime: string | null; url: string | null };
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) return Response.json({ error: "File exceeds 4 MB" }, { status: 413 });
      const bytes = new Uint8Array(await file.arrayBuffer());
      const mime = sniffImageType(Buffer.from(bytes))?.mime ?? (Buffer.from(bytes).toString("ascii", 4, 8) === "ftyp" ? "video/mp4" : null);
      if (!mime || (kind === "image" ? !mime.startsWith("image/") : mime !== "video/mp4")) return Response.json({ error: "File type does not match media slot" }, { status: 400 });
      data = { file: bytes, mime, url: null };
    } else if (URL.canParse(url) && new URL(url).protocol === "https:" && url.length <= 4000) {
      data = { file: null, mime: null, url };
    } else {
      return Response.json({ error: "Choose a file or HTTPS URL" }, { status: 400 });
    }
    if (current) {
      if (current.version !== version || savedSource(current.label) !== source) {
        return Response.json({ error: "Media changed. Refresh first." }, { status: 409 });
      }
      const result = await prisma.websiteMedia.updateMany({ where: { id: current.id, version }, data: { ...data, version: { increment: 1 } } });
      if (result.count !== 1) return Response.json({ error: "Media changed. Refresh first." }, { status: 409 });
    } else {
      if (version !== 0) return Response.json({ error: "Media changed. Refresh first." }, { status: 409 });
      savedId = createHash("md5").update([actor.tenantId, page, language, section, source].join("/")).digest("hex");
      try {
        await prisma.websiteMedia.create({ data: {
          id: savedId, ...where, kind,
          label: JSON.stringify({ source, description }), ...data, version: 1,
        } });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          return Response.json({ error: "Media changed. Refresh first." }, { status: 409 });
        }
        throw error;
      }
    }
  }
  await logAudit({ action: String(form.get("operation")) === "reset" ? "websiteMedia.reset" : "websiteMedia.save",
    entity: "websiteMedia", entityId: savedId });
  revalidatePath(`/website/komibright/${page}`);
  return Response.json({ ok: true });
}
