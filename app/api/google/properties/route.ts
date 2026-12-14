import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getGoogleAccessToken, googleApi } from "@/lib/google-analytics";

type AccountSummaries = { accountSummaries?: Array<{ displayName?: string; propertySummaries?: Array<{ displayName?: string; property?: string }> }> };
type SearchConsoleSites = { siteEntry?: Array<{ siteUrl: string; permissionLevel: string }> };

export async function GET() {
  const { tenantId } = await getTenantFromSession();
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
  if (tenant.slug !== "komibright") return Response.json({ error: "Not found" }, { status: 404 });
  const auth = await getGoogleAccessToken(tenantId);
  if (!auth) return Response.json({ error: "Google is not connected" }, { status: 409 });
  try {
    const [accounts, sites] = await Promise.all([
      googleApi<AccountSummaries>("https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200", auth.accessToken),
      googleApi<SearchConsoleSites>("https://www.googleapis.com/webmasters/v3/sites", auth.accessToken),
    ]);
    const properties = (accounts.accountSummaries ?? []).flatMap((account) =>
      (account.propertySummaries ?? []).map((property) => ({
        id: property.property?.replace(/^properties\//, "") ?? "",
        name: property.displayName ?? "GA4 property",
        account: account.displayName ?? "Google Analytics",
      })),
    ).filter((property) => property.id);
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
