import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";

export async function PATCH(request: Request) {
  const { tenantId, role } = await getTenantFromSession();
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
  if (tenant.slug !== "komibright") return Response.json({ error: "Not found" }, { status: 404 });
  if (role !== "OWNER") return Response.json({ error: "Owner access required" }, { status: 403 });
  const body = await request.json().catch(() => null) as { ga4PropertyId?: unknown; searchConsoleSiteUrl?: unknown } | null;
  const ga4PropertyId = typeof body?.ga4PropertyId === "string" ? body.ga4PropertyId : "";
  const searchConsoleSiteUrl = typeof body?.searchConsoleSiteUrl === "string" ? body.searchConsoleSiteUrl : "";
  if ((ga4PropertyId && !/^\d{5,20}$/.test(ga4PropertyId)) || (searchConsoleSiteUrl && !/^https?:\/\//i.test(searchConsoleSiteUrl) && !searchConsoleSiteUrl.startsWith("sc-domain:"))) {
    return Response.json({ error: "Choose valid Google properties." }, { status: 400 });
  }
  await prisma.googleAnalyticsConnection.update({
    where: { tenantId }, data: { ga4PropertyId: ga4PropertyId || null, searchConsoleSiteUrl: searchConsoleSiteUrl || null },
  });
  return Response.json({ ok: true });
}
