import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";

export async function POST() {
  const { tenantId, role } = await getTenantFromSession();
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
  if (tenant.slug !== "komibright") return Response.json({ error: "Not found" }, { status: 404 });
  if (role !== "OWNER") return Response.json({ error: "Owner access required" }, { status: 403 });
  await prisma.googleAnalyticsConnection.deleteMany({ where: { tenantId } });
  return Response.json({ ok: true });
}
