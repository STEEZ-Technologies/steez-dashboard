import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getGoogleAccessToken, googleApi } from "@/lib/google-analytics";
import { listGa4Properties } from "@/lib/google-ga4-properties";

type SearchConsoleSites = { siteEntry?: Array<{ siteUrl: string; permissionLevel: string }> };

export async function GET() {
  const { tenantId } = await getTenantFromSession();
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
  if (tenant.slug !== "komibright") return Response.json({ error: "Not found" }, { status: 404 });
  try {
    const auth = await getGoogleAccessToken(tenantId);
    if (!auth) return Response.json({ error: "Google is not connected" }, { status: 409 });
    const [properties, sites] = await Promise.all([
      listGa4Properties((url) => googleApi(url, auth.accessToken)),
      googleApi<SearchConsoleSites>("https://www.googleapis.com/webmasters/v3/sites", auth.accessToken),
    ]);
    return Response.json({
      properties,
      sites: (sites.siteEntry ?? []).map(({ siteUrl, permissionLevel }) => ({ siteUrl, permissionLevel })),
      selectedPropertyId: auth.connection.ga4PropertyId,
      selectedSiteUrl: auth.connection.searchConsoleSiteUrl,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load Google properties";
    return Response.json({ error: message }, { status: 502 });
  }
}
