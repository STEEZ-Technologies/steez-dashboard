import { prisma } from "@/lib/db";
import { getTenantFromSession } from "@/lib/tenant";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getTenantFromSession();
  const tenant = await prisma.tenant.findUnique({ where: { id: actor.tenantId }, select: { slug: true } });
  if (tenant?.slug !== "komibright") return new Response(null, { status: 403 });
  const media = await prisma.websiteMedia.findFirst({
    where: { id: (await params).id, tenantId: actor.tenantId },
    select: { file: true, mime: true },
  });
  if (!media?.file || !media.mime) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(media.file), { headers: {
    "Content-Type": media.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  } });
}
